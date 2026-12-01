#!/usr/bin/env python3
"""Fetch public YouTube channel stats and aggregate public per-video likes/comments."""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "stats.json"
API_BASE = "https://www.googleapis.com/youtube/v3"
API_KEY = os.environ.get("YOUTUBE_API_KEY", "").strip()
CHANNEL_HANDLE = os.environ.get("YOUTUBE_CHANNEL_HANDLE", "JexiCZ").strip().lstrip("@")
MAX_HISTORY = 2160  # около 90 дней ежечасных точек
MAX_AGGREGATE_VIDEOS = 20000  # ограничение защищает дневную квоту очень больших каналов
AGGREGATE_REFRESH_HOURS = 24


def api_get(endpoint: str, params: dict) -> dict:
    query = dict(params)
    query["key"] = API_KEY
    url = f"{API_BASE}/{endpoint}?{urlencode(query)}"
    request = Request(url, headers={"User-Agent": "JexiCZ-Creator-Dashboard/2.0"})
    try:
        with urlopen(request, timeout=35) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            message = json.loads(body).get("error", {}).get("message", body)
        except json.JSONDecodeError:
            message = body
        raise RuntimeError(f"YouTube API вернул HTTP {exc.code}: {message}") from exc
    except (URLError, TimeoutError) as exc:
        raise RuntimeError(f"Не удалось связаться с YouTube API: {exc}") from exc


def safe_int(value):
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def load_existing() -> dict:
    if not DATA_FILE.exists():
        return {"schemaVersion": 2, "channel": {}, "latestVideos": [], "history": []}
    try:
        data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {"schemaVersion": 2, "channel": {}, "latestVideos": [], "history": []}
    except (json.JSONDecodeError, OSError):
        return {"schemaVersion": 2, "channel": {}, "latestVideos": [], "history": []}


def thumbnail_from(snippet: dict) -> str | None:
    thumbnails = snippet.get("thumbnails", {})
    for size in ("maxres", "standard", "high", "medium", "default"):
        value = thumbnails.get(size, {}).get("url")
        if value:
            return value
    return None


def parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        return None


def should_refresh_aggregate(existing_totals: dict, now: datetime) -> bool:
    last_scan = parse_datetime(existing_totals.get("scannedAt"))
    if not last_scan:
        return True
    return now - last_scan >= timedelta(hours=AGGREGATE_REFRESH_HOURS)


def chunks(items: list[str], size: int):
    for start in range(0, len(items), size):
        yield items[start:start + size]


def aggregate_public_video_stats(uploads_playlist_id: str, scanned_at: str) -> dict:
    """Sum public like/comment counters for videos accessible in the uploads playlist.

    PlaylistItems and videos.list each cost one quota unit per request. A full scan is
    limited to MAX_AGGREGATE_VIDEOS and is refreshed once every 24 hours.
    """
    video_ids: list[str] = []
    page_token = None
    truncated = False

    while True:
        params = {"part": "contentDetails", "playlistId": uploads_playlist_id, "maxResults": 50}
        if page_token:
            params["pageToken"] = page_token
        page = api_get("playlistItems", params)
        for item in page.get("items", []):
            video_id = item.get("contentDetails", {}).get("videoId")
            if video_id:
                video_ids.append(video_id)
                if len(video_ids) >= MAX_AGGREGATE_VIDEOS:
                    truncated = bool(page.get("nextPageToken"))
                    break
        if truncated or len(video_ids) >= MAX_AGGREGATE_VIDEOS:
            break
        page_token = page.get("nextPageToken")
        if not page_token:
            break

    total_likes = 0
    total_comments = 0
    missing_like_stats = 0
    missing_comment_stats = 0
    returned_videos = 0

    for batch in chunks(video_ids, 50):
        response = api_get("videos", {"part": "statistics", "id": ",".join(batch)})
        returned_videos += len(response.get("items", []))
        for video in response.get("items", []):
            stats = video.get("statistics", {})
            likes = safe_int(stats.get("likeCount"))
            comments = safe_int(stats.get("commentCount"))
            if likes is None:
                missing_like_stats += 1
            else:
                total_likes += likes
            if comments is None:
                missing_comment_stats += 1
            else:
                total_comments += comments

    # If some playlist items no longer resolve to a public video, mark the scan partial.
    complete = not truncated and returned_videos == len(video_ids)
    return {
        "likes": total_likes,
        "comments": total_comments,
        "videosScanned": returned_videos,
        "playlistItemsFound": len(video_ids),
        "complete": complete,
        "scannedAt": scanned_at,
        "missingLikeStats": missing_like_stats,
        "missingCommentStats": missing_comment_stats,
        "maxVideos": MAX_AGGREGATE_VIDEOS,
    }


def get_latest_videos(channel: dict) -> list[dict]:
    uploads_id = channel.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    if not uploads_id:
        return []
    playlist = api_get("playlistItems", {
        "part": "snippet,contentDetails",
        "playlistId": uploads_id,
        "maxResults": 8,
    })
    items = playlist.get("items", [])
    ids = [item.get("contentDetails", {}).get("videoId") for item in items]
    ids = [video_id for video_id in ids if video_id]
    if not ids:
        return []

    details = api_get("videos", {"part": "snippet,statistics", "id": ",".join(ids)})
    by_id = {item.get("id"): item for item in details.get("items", [])}
    result = []
    for item in items:
        video_id = item.get("contentDetails", {}).get("videoId")
        video = by_id.get(video_id)
        if not video:
            continue
        video_snippet = video.get("snippet", {})
        video_stats = video.get("statistics", {})
        result.append({
            "id": video_id,
            "title": video_snippet.get("title", "Видео без названия"),
            "publishedAt": video_snippet.get("publishedAt") or item.get("contentDetails", {}).get("videoPublishedAt"),
            "thumbnail": thumbnail_from(video_snippet),
            "viewCount": safe_int(video_stats.get("viewCount")),
            "likeCount": safe_int(video_stats.get("likeCount")),
            "commentCount": safe_int(video_stats.get("commentCount")),
        })
    return result


def main() -> int:
    if not API_KEY:
        print("ERROR: переменная YOUTUBE_API_KEY не задана.", file=sys.stderr)
        return 2

    existing = load_existing()
    now = datetime.now(timezone.utc).replace(microsecond=0)
    now_iso = now.isoformat().replace("+00:00", "Z")

    channel_response = api_get("channels", {
        "part": "snippet,statistics,contentDetails,brandingSettings",
        "forHandle": CHANNEL_HANDLE,
    })
    channels = channel_response.get("items", [])
    if not channels:
        raise RuntimeError(f"Канал @{CHANNEL_HANDLE} не найден через YouTube Data API. Проверь YOUTUBE_CHANNEL_HANDLE.")

    channel_resource = channels[0]
    snippet = channel_resource.get("snippet", {})
    raw_stats = channel_resource.get("statistics", {})
    hidden = bool(raw_stats.get("hiddenSubscriberCount", False))
    subscribers = None if hidden else safe_int(raw_stats.get("subscriberCount"))
    views = safe_int(raw_stats.get("viewCount"))
    video_count = safe_int(raw_stats.get("videoCount"))
    uploads_id = channel_resource.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")

    previous_channel = existing.get("channel", {}) if isinstance(existing.get("channel"), dict) else {}
    previous_totals = previous_channel.get("totals", {}) if isinstance(previous_channel.get("totals"), dict) else {}
    if uploads_id and should_refresh_aggregate(previous_totals, now):
        totals = aggregate_public_video_stats(uploads_id, now_iso)
        print(f"Deep scan: videos={totals['videosScanned']}, likes={totals['likes']}, comments={totals['comments']}, complete={totals['complete']}")
    else:
        totals = previous_totals or {
            "likes": None, "comments": None, "videosScanned": 0,
            "complete": False, "scannedAt": None,
            "missingLikeStats": 0, "missingCommentStats": 0,
        }
        if totals.get("scannedAt"):
            print(f"Using cached channel totals from {totals['scannedAt']}; next deep scan after 24 hours.")

    latest_videos = get_latest_videos(channel_resource)
    previous_history = existing.get("history", [])
    if not isinstance(previous_history, list):
        previous_history = []
    snapshot = {
        "timestamp": now_iso,
        "subscribers": subscribers,
        "views": views,
        "videoCount": video_count,
        "likes": safe_int(totals.get("likes")),
        "comments": safe_int(totals.get("comments")),
    }
    # Keep hourly samples for the chart; avoid duplicate workflow retries in the same minute.
    if not previous_history or previous_history[-1].get("timestamp", "")[:16] != now_iso[:16]:
        previous_history.append(snapshot)

    branding_image = channel_resource.get("brandingSettings", {}).get("image", {})
    banner = branding_image.get("bannerExternalUrl") or branding_image.get("bannerImageUrl")
    output = {
        "schemaVersion": 2,
        "status": "ok",
        "updatedAt": now_iso,
        "message": "Публичные данные получены через YouTube Data API.",
        "channel": {
            "id": channel_resource.get("id"),
            "title": snippet.get("title") or "JexiCZ",
            "description": snippet.get("description", ""),
            "customUrl": snippet.get("customUrl", f"@{CHANNEL_HANDLE}"),
            "thumbnail": thumbnail_from(snippet),
            "banner": banner,
            "subscribers": subscribers,
            "subscriberCountVisible": not hidden,
            "views": views,
            "videoCount": video_count,
            "uploadsPlaylistId": uploads_id,
            "totals": totals,
        },
        "latestVideos": latest_videos,
        "history": previous_history[-MAX_HISTORY:],
    }

    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    temp_file = DATA_FILE.with_suffix(".json.tmp")
    temp_file.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp_file.replace(DATA_FILE)
    print(
        f"Updated @{CHANNEL_HANDLE}: subscribers={subscribers}, views={views}, "
        f"videos={video_count}, public_likes={totals.get('likes')}, "
        f"public_comments={totals.get('comments')}, latest={len(latest_videos)}"
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:  # Fail Actions clearly; do not overwrite last successful stats.
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
