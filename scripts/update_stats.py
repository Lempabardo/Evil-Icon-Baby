#!/usr/bin/env python3
"""Fetch public YouTube channel statistics and preserve a small history file."""
from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "stats.json"
API_BASE = "https://www.googleapis.com/youtube/v3"
API_KEY = os.environ.get("YOUTUBE_API_KEY", "").strip()
CHANNEL_HANDLE = os.environ.get("YOUTUBE_CHANNEL_HANDLE", "JexiCZ").strip().lstrip("@")
MAX_HISTORY = 2160  # примерно 90 дней при ежечасном запуске


def api_get(endpoint: str, params: dict) -> dict:
    query = dict(params)
    query["key"] = API_KEY
    url = f"{API_BASE}/{endpoint}?{urlencode(query)}"
    request = Request(url, headers={"User-Agent": "JexiCZ-Creator-Dashboard/1.0"})
    try:
        with urlopen(request, timeout=25) as response:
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


def load_existing() -> dict:
    if not DATA_FILE.exists():
        return {"schemaVersion": 1, "channel": {}, "latestVideos": [], "history": []}
    try:
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"schemaVersion": 1, "channel": {}, "latestVideos": [], "history": []}


def thumbnail_from(snippet: dict) -> str | None:
    thumbs = snippet.get("thumbnails", {})
    for size in ("maxres", "standard", "high", "medium", "default"):
        if thumbs.get(size, {}).get("url"):
            return thumbs[size]["url"]
    return None


def main() -> int:
    if not API_KEY:
        print("ERROR: переменная YOUTUBE_API_KEY не задана.", file=sys.stderr)
        return 2

    existing = load_existing()
    now = datetime.now(timezone.utc).replace(microsecond=0)
    now_iso = now.isoformat().replace("+00:00", "Z")

    # channels.list supports resolving a channel by its YouTube handle.
    channel_response = api_get("channels", {
        "part": "snippet,statistics,contentDetails",
        "forHandle": CHANNEL_HANDLE,
    })
    channels = channel_response.get("items", [])
    if not channels:
        raise RuntimeError(f"Канал @{CHANNEL_HANDLE} не найден через YouTube Data API. Проверь YOUTUBE_CHANNEL_HANDLE.")

    channel = channels[0]
    snippet = channel.get("snippet", {})
    raw_stats = channel.get("statistics", {})
    hidden = bool(raw_stats.get("hiddenSubscriberCount", False))
    subscribers = None if hidden else safe_int(raw_stats.get("subscriberCount"))
    views = safe_int(raw_stats.get("viewCount"))
    video_count = safe_int(raw_stats.get("videoCount"))

    latest_videos = get_latest_videos(channel)

    previous_history = existing.get("history", [])
    if not isinstance(previous_history, list):
        previous_history = []
    snapshot = {
        "timestamp": now_iso,
        "subscribers": subscribers,
        "views": views,
        "videoCount": video_count,
    }
    # Avoid adding a duplicate sample if workflow is manually re-run within the same minute.
    if not previous_history or previous_history[-1].get("timestamp", "")[:16] != now_iso[:16]:
        previous_history.append(snapshot)

    output = {
        "schemaVersion": 1,
        "status": "ok",
        "updatedAt": now_iso,
        "message": "Публичные данные получены через YouTube Data API.",
        "channel": {
            "id": channel.get("id"),
            "title": snippet.get("title") or "JexiCZ",
            "description": snippet.get("description", ""),
            "customUrl": snippet.get("customUrl", f"@{CHANNEL_HANDLE}"),
            "thumbnail": thumbnail_from(snippet),
            "subscribers": subscribers,
            "subscriberCountVisible": not hidden,
            "views": views,
            "videoCount": video_count,
            "uploadsPlaylistId": channel.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads"),
        },
        "latestVideos": latest_videos,
        "history": previous_history[-MAX_HISTORY:],
    }

    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    temp_file = DATA_FILE.with_suffix(".json.tmp")
    temp_file.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp_file.replace(DATA_FILE)
    print(f"Updated @{CHANNEL_HANDLE}: subscribers={subscribers}, views={views}, videos={video_count}, recent={len(latest_videos)}")
    return 0


def safe_int(value):
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None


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
        })
    return result


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:  # Fail the Actions run clearly; don't overwrite the last good stats.
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
