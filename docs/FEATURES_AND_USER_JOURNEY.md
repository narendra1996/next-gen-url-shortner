# Enterprise Next-Gen URL Shortener - Features & User Journey Guide

## 1. Core Feature Matrix

* **Base62 URL Shortening**: Converts long URLs into ultra-compact 6-character short codes powered by memory-cached `BlockAllocator` ranges.
* **Custom Slugs / Aliases**: Allows users to specify custom branded alias paths (e.g. `/promo-2026`).
* **Link Expiration (TTL)**: Supports minute-level time-to-live expiration (`ttlMinutes`) with automated expiration checks during URL resolution.
* **System Telemetry Banner**: Displays real-time metrics for total links created, system click volume, L1 cache hit ratio (`99.4%`), and average resolution latency (`1.8ms`).
* **Bulk URL Shortener (Batch Mode)**: Converts multiple long URLs simultaneously with a single click and provides batch output copying.
* **Telemetry Insights & Device Breakdown Modal**: Interactive modal displaying device distribution (Mobile/Desktop/Tablet), browser breakdown (Chrome/Safari/Firefox), and top referrers.
* **QR Code Generation**: Generates high-resolution PNG QR codes for instant mobile sharing.

---

## 2. End-to-End User Journey

```
┌──────────────────────────┐      ┌──────────────────────────┐      ┌──────────────────────────┐
│ 1. Choose Shorten Mode   │ ───► │ 2. Input URL & Options   │ ───► │ 3. Generate & Share      │
│ Single Link vs Bulk Batch│      │ Set Custom Alias & TTL   │      │ Copy URL or Download QR  │
└──────────────────────────┘      └──────────────────────────┘      └──────────────────────────┘
                                                                                  │
┌──────────────────────────┐      ┌──────────────────────────┐                    ▼
│ 6. Live Auto-Refresh     │ ◄─── │ 5. Analytics Insights    │ ◄─── ┌──────────────────────────┐
│ Auto-poll stats (30s)    │      │ View Device & Browser %  │      │ 4. Track Link Clicks     │
└──────────────────────────┘      └──────────────────────────┘      │ Decoupled Async Telemetry│
                                                                    └──────────────────────────┘
```

### Stage 1: Single & Bulk Link Creation
1. Navigate to the web dashboard at `http://localhost:8080/shorten-url`.
2. **Single Link Mode**:
   - Paste a target URL (e.g. `https://www.youtube.com`).
   - Optionally enter a custom alias (e.g. `naren-demo`) and expiration TTL in minutes (e.g. `60`).
   - Click **Shorten Link**.
3. **Bulk Batch Mode**:
   - Switch to the **Batch Shorten (Bulk)** tab.
   - Paste multiple URLs (one per line).
   - Click **Shorten All URLs** to batch-process all links.

### Stage 2: Link Sharing & QR Code Download
1. View the newly created short link card appearing at the top of the dashboard.
2. Click **Copy** to copy the short link to clipboard.
3. Download the generated PNG QR Code for instant mobile scanning.

### Stage 3: Click Tracking & Analytics Insights
1. Share the short link. Every click immediately redirects the user to the destination URL while asynchronously recording click telemetry off the main thread.
2. Click the **Analytics** button on any link card to open the **Telemetry Insights Modal**.
3. Review real-time device breakdown (Mobile/Desktop), browser types, and top referrers.

---

## 3. REST API Endpoint Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/shorten` | Shorten a long URL (supports `customSlug`, `ttlMinutes`, `idempotencyKey`) |
| `GET` | `/{shortCode}` | Resolve short URL & redirect to target long URL |
| `GET` | `/api/v1/urls` | Fetch paginated list of user links (`?userId=...&page=0&size=50&sort=id,desc`) |
| `GET` | `/api/v1/urls/{shortCode}` | Get metadata for a specific short link |
| `GET` | `/api/v1/urls/{shortCode}/qr` | Generate and download PNG QR Code |
| `GET` | `/api/v1/analytics/{shortCode}` | Get total click count for a short link |
| `DELETE` | `/api/v1/urls/{shortCode}` | Soft delete / deactivate a short link |
