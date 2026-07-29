package com.enterprise.url.shortner.common.dto;

import com.enterprise.url.shortner.common.validation.SafeUrl;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ShortenRequest {
    
    @NotBlank(message = "URL cannot be blank")
    @Size(max = 2048, message = "URL cannot exceed 2048 characters")
    @SafeUrl
    private String url;

    @Size(max = 128, message = "Idempotency key cannot exceed 128 characters")
    private String idempotencyKey;

    @Size(max = 64, message = "Custom slug cannot exceed 64 characters")
    private String customSlug;

    private Integer ttlMinutes;

    public ShortenRequest() {}

    public ShortenRequest(String url, String idempotencyKey) {
        this.url = url;
        this.idempotencyKey = idempotencyKey;
    }

    public ShortenRequest(String url, String idempotencyKey, String customSlug, Integer ttlMinutes) {
        this.url = url;
        this.idempotencyKey = idempotencyKey;
        this.customSlug = customSlug;
        this.ttlMinutes = ttlMinutes;
    }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public String getCustomSlug() { return customSlug; }
    public void setCustomSlug(String customSlug) { this.customSlug = customSlug; }
    public Integer getTtlMinutes() { return ttlMinutes; }
    public void setTtlMinutes(Integer ttlMinutes) { this.ttlMinutes = ttlMinutes; }
}
