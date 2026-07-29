# Enterprise Next-Gen URL Shortener - Architecture Specification

## 1. Executive Summary

The **Enterprise Next-Gen URL Shortener** is a high-throughput, low-latency URL shortening engine built as a Maven multi-module Spring Boot application. Designed to process millions of redirects per minute, it uses a distributed ID range allocator (`BlockAllocator`), Caffeine L1 in-memory caching, Liquibase schema management, and decoupled asynchronous event analytics.

---

## 2. System Architecture & Module Boundaries

```mermaid
graph TD
    Client[Web UI / REST Clients] --> WebApp[shortner-app / Spring MVC Controllers]
    WebApp --> RateLimiter[Bucket4j Rate Limiting Interceptor]
    RateLimiter --> Core[shortner-core / ShortenerService & ResolverService]
    Core --> L1Cache[Caffeine L1 Cache]
    Core --> BlockAlloc[BlockAllocator Engine]
    BlockAlloc --> DB[(H2 / PostgreSQL DB)]
    Core --> EventPublisher[Spring ApplicationEventPublisher]
    EventPublisher -->|Async Thread Pool| Analytics[shortner-analytics / ClickTrackingService]
    Analytics --> AnalyticsDB[(ClickEvent Table)]
```

### Module Responsibilities

1. **`shortner-common`**: Base62 codec, custom exceptions (`UrlNotFoundException`, `TooManyRequestsException`), validation annotations (`@SafeUrl`), and shared DTOs (`ShortenRequest`, `ShortenResponse`).
2. **`shortner-core`**: Primary domain logic, Spring Data JDBC repositories, `BlockAllocator` ID range allocation, Liquibase changelogs, and QR code rendering.
3. **`shortner-analytics`**: Decoupled click event tracking using `@Async` listeners and Spring application events.
4. **`shortner-app`**: Spring Boot application entry point, REST controllers, rate limiting interceptor (`Bucket4j`), and static SPA web UI.

---

## 3. Core Algorithms & Performance Mechanics

### A. Atomic ID Allocation (`BlockAllocator`)
To avoid database auto-increment bottlenecks or random string collisions:
- The engine pre-allocates a block of 1,000 IDs at a time from the database using a pessimistic write lock (`FOR UPDATE`).
- IDs are issued rapidly from memory using an `AtomicLong` sequence.
- Numbers are converted into ultra-compact short codes via **Base62 Encoding** (`0-9`, `a-z`, `A-Z`).

### B. Multi-Layer Caching Architecture
- **L1 In-Memory Cache**: Caffeine cache stores active short-code-to-long-URL mappings with a 10,000-item capacity and write-through cache updating.
- **L2 Persistence**: Spring Data JDBC with H2 (local dev) or PostgreSQL (production).

### C. Decoupled Click Event Telemetry
- Redirect requests (`GET /{shortCode}`) resolve URL mappings immediately and fire a `UrlClickedEvent`.
- An `@Async` event listener (`AnalyticsEventListener`) processes the click off the critical path, parsing user-agent device signatures and recording telemetry without adding latency to the redirect response.

---

## 4. Technical Stack

* **Framework**: Java 21, Spring Boot 3.3.0
* **Persistence**: Spring Data JDBC, Liquibase 4.27
* **Caching & Rate Limiting**: Caffeine Cache 3.1, Bucket4j 8.10
* **Database**: H2 (In-Memory Dev), PostgreSQL (Prod Docker)
* **Frontend**: Glassmorphic SPA (HTML5, Vanilla JS, CSS3 Design System)
