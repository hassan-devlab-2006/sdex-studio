# Media brand screening (2026-12-01) - one real request per site and image CDN

## ALLOWED (site + image CDN serve us, no whole-site robots disallow)
- Spotify: open.spotify.com robots allow all except /local/ /download/ /embed/; i.scdn.co + image-cdn-ak.spotifycdn.com allow all, HEAD 200
- MUBI: partial disallows (/login /search) only; images.mubicdn.net 200
- Paramount+: wwwimage-us.pplusstatic.com 200
- Peacock: site + CDN 200
- Pluto TV: wwwimage-us.plutostatic.tv 200
- Deezer: cdn-images.dzcdn.net 200
- Bandcamp: f4.bcbits.com 200
- Vimeo: f.vimeocdn.com 200
- Twitch: channel pages 200

## BLOCKED (replaced, not usable)
- Netflix, Disney+, Hulu: robots.txt Disallow: / for all agents
- Max: image CDN 403
- Crunchyroll: 403
- Tidal: 403
- Anghami: 406
- YouTube: watch page 429
- SoundCloud: image CDN 403
- Prime Video: unreliable responses

## INCONCLUSIVE (kept out until proven)
- tv.apple.com, music.apple.com, shahid.mbc.net, rakuten.tv, tubitv.com (need HTTP/1.1 retries; images JS-only)

Raw robots.txt files and response logs are in the work area; sample brand chosen from the allowed list.
