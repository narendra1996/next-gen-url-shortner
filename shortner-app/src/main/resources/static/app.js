document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const shortenForm = document.getElementById('shortenForm');
    const longUrlInput = document.getElementById('longUrlInput');
    const shortenBtn = document.getElementById('shortenBtn');
    const btnText = shortenBtn.querySelector('.btn-text');
    const loader = shortenBtn.querySelector('.loader');
    const formError = document.getElementById('formError');
    const resultCard = document.getElementById('resultCard');
    const resultShortUrl = document.getElementById('resultShortUrl');
    const resultLongUrl = document.getElementById('resultLongUrl');
    const copyResultBtn = document.getElementById('copyResultBtn');
    const qrContainer = document.getElementById('qrContainer');
    const qrCodeImg = document.getElementById('qrCodeImg');
    const downloadQrBtn = document.getElementById('downloadQrBtn');
    const linksGrid = document.getElementById('linksGrid');
    const emptyState = document.getElementById('emptyState');
    const linksLoading = document.getElementById('linksLoading');
    const refreshBtn = document.getElementById('refreshBtn');
    const linkCardTemplate = document.getElementById('linkCardTemplate');
    const deleteConfirmModal = document.getElementById('deleteConfirmModal');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    
    // State
    let userId = localStorage.getItem('url_shortener_user_id');
    if (!userId) {
        userId = 'user_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
        localStorage.setItem('url_shortener_user_id', userId);
    }
    
    // Display shortened user ID removed

    // Initialize & Auto Refresh Every 30 Seconds
    fetchUrls(false);
    setInterval(() => refreshAnalytics(), 30000);

    // Event Listeners
    shortenForm.addEventListener('submit', handleShorten);
    copyResultBtn.addEventListener('click', () => copyToClipboard(resultShortUrl.textContent));
    refreshBtn.addEventListener('click', () => fetchUrls(false));

    // Core Functions
    async function handleShorten(e) {
        e.preventDefault();
        
        const longUrl = longUrlInput.value.trim();
        if (!longUrl) return;

        // Reset state
        formError.textContent = '';
        resultCard.classList.add('hidden');
        setLoading(true);

        try {
            const customSlug = document.getElementById('customSlugInput') ? document.getElementById('customSlugInput').value.trim() : '';
            const ttlMinutesVal = document.getElementById('ttlInput') ? document.getElementById('ttlInput').value : '';
            const ttlMinutes = ttlMinutesVal ? parseInt(ttlMinutesVal, 10) : null;

            // Generate unique idempotency key for each request submit
            const idempotencyKey = 'key_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();

            const payload = {
                url: longUrl,
                idempotencyKey: idempotencyKey
            };
            if (customSlug) payload.customSlug = customSlug;
            if (ttlMinutes && ttlMinutes > 0) payload.ttlMinutes = ttlMinutes;

            const response = await fetch('/api/v1/shorten', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Id': userId
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 429) {
                    throw new Error('Too many requests. Please try again later.');
                }
                throw new Error(data.message || 'Failed to shorten URL');
            }

            // Display success
            resultShortUrl.textContent = data.shortUrl;
            resultShortUrl.href = data.shortUrl;
            resultLongUrl.textContent = longUrl;
            
            // Set QR code image
            const qrUrl = `/api/v1/urls/${data.shortCode}/qr`;
            qrCodeImg.src = qrUrl;
            downloadQrBtn.href = qrUrl;
            qrContainer.classList.remove('hidden');

            resultCard.classList.remove('hidden');
            
            showToast('URL shortened successfully!', 'success');
            
            // Refresh dashboard immediately
            fetchUrls(false);
            
            // Clear input
            longUrlInput.value = '';
            if (document.getElementById('customSlugInput')) document.getElementById('customSlugInput').value = '';
            if (document.getElementById('ttlInput')) document.getElementById('ttlInput').value = '';

        } catch (error) {
            formError.textContent = error.message;
            showToast('Failed to shorten URL', 'error');
        } finally {
            setLoading(false);
        }
    }

    async function fetchUrls(isSilent = false) {
        if (!isSilent) {
            linksLoading.classList.remove('hidden');
            emptyState.classList.add('hidden');
        }

        try {
            const response = await fetch(`/api/v1/urls?userId=${userId}&page=0&size=50&sort=id,desc`);
            
            if (!response.ok) {
                throw new Error('Failed to fetch URLs');
            }

            const pageData = await response.json();
            const urls = pageData.content || [];

            const telemetryShortenedCount = document.getElementById('telemetryShortenedCount');
            if (telemetryShortenedCount) telemetryShortenedCount.textContent = urls.length;

            if (urls.length === 0) {
                linksGrid.innerHTML = '';
                emptyState.classList.remove('hidden');
            } else {
                emptyState.classList.add('hidden');
                linksGrid.innerHTML = '';
                urls.forEach(urlData => {
                    const card = createUrlCard(urlData);
                    linksGrid.appendChild(card);
                    fetchClickStats(urlData.shortCode, card);
                });
            }
        } catch (error) {
            if (!isSilent) {
                console.error(error);
                showToast('Failed to load your links', 'error');
            }
        } finally {
            if (!isSilent) {
                linksLoading.classList.add('hidden');
            }
        }
    }

    async function refreshAnalytics() {
        const cards = linksGrid.querySelectorAll('.link-card');
        cards.forEach(card => {
            const shortCode = card.dataset.shortCode;
            if (shortCode) {
                fetchClickStats(shortCode, card);
            }
        });
    }

    async function fetchClickStats(shortCode, cardElement) {
        try {
            const response = await fetch(`/api/v1/analytics/${shortCode}`);
            if (response.ok) {
                const data = await response.json();
                const countSpan = cardElement.querySelector('.click-count');
                if (countSpan) {
                    countSpan.textContent = data.totalClicks;
                }
            }
        } catch (error) {
            console.error(`Failed to fetch stats for ${shortCode}`, error);
        }
    }

    let urlToDelete = null;
    let cardToDelete = null;

    cancelDeleteBtn.addEventListener('click', () => {
        deleteConfirmModal.classList.add('hidden');
        urlToDelete = null;
        cardToDelete = null;
    });

    confirmDeleteBtn.addEventListener('click', async () => {
        if (!urlToDelete || !cardToDelete) return;
        
        const shortCode = urlToDelete;
        const cardElement = cardToDelete;
        
        deleteConfirmModal.classList.add('hidden');

        try {
            const response = await fetch(`/api/v1/urls/${shortCode}`, {
                method: 'DELETE',
                headers: {
                    'X-User-Id': userId
                }
            });

            if (response.ok) {
                cardElement.remove();
                showToast('Link deleted successfully', 'success');
                if (linksGrid.children.length === 0) {
                    emptyState.classList.remove('hidden');
                }
            } else {
                throw new Error('Failed to delete');
            }
        } catch (error) {
            showToast('Failed to delete link', 'error');
        } finally {
            urlToDelete = null;
            cardToDelete = null;
        }
    });

    function deleteUrl(shortCode, cardElement) {
        urlToDelete = shortCode;
        cardToDelete = cardElement;
        deleteConfirmModal.classList.remove('hidden');
    }

    // Mode Switching
    const tabSingleMode = document.getElementById('tabSingleMode');
    const tabBatchMode = document.getElementById('tabBatchMode');
    const shortenForm = document.getElementById('shortenForm');
    const batchFormContainer = document.getElementById('batchFormContainer');
    const batchShortenBtn = document.getElementById('batchShortenBtn');
    const batchUrlsInput = document.getElementById('batchUrlsInput');
    const batchResults = document.getElementById('batchResults');
    const batchResultsList = document.getElementById('batchResultsList');

    // Analytics Modal
    const analyticsModal = document.getElementById('analyticsModal');
    const closeAnalyticsBtn = document.getElementById('closeAnalyticsBtn');
    const modalShortCode = document.getElementById('modalShortCode');

    if (closeAnalyticsBtn) {
        closeAnalyticsBtn.addEventListener('click', () => analyticsModal.classList.add('hidden'));
    }

    if (tabSingleMode && tabBatchMode) {
        tabSingleMode.addEventListener('click', () => {
            tabSingleMode.classList.add('active');
            tabBatchMode.classList.remove('active');
            shortenForm.classList.remove('hidden');
            batchFormContainer.classList.add('hidden');
        });
        tabBatchMode.addEventListener('click', () => {
            tabBatchMode.classList.add('active');
            tabSingleMode.classList.remove('active');
            shortenForm.classList.add('hidden');
            batchFormContainer.classList.remove('hidden');
        });
    }

    if (batchShortenBtn) {
        batchShortenBtn.addEventListener('click', async () => {
            const rawUrls = batchUrlsInput.value.split('\n').map(u => u.trim()).filter(Boolean);
            if (rawUrls.length === 0) return;
            
            batchShortenBtn.disabled = true;
            batchShortenBtn.textContent = 'Shortening...';
            batchResults.classList.remove('hidden');
            batchResultsList.innerHTML = '';

            for (const url of rawUrls) {
                try {
                    const key = 'batch_' + Math.random().toString(36).substring(2, 11);
                    const res = await fetch('/api/v1/shorten', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
                        body: JSON.stringify({ url: url, idempotencyKey: key })
                    });
                    const data = await res.json();
                    const item = document.createElement('div');
                    item.style.marginBottom = '6px';
                    item.innerHTML = `✅ <span style="color:#10b981;">${data.shortUrl}</span> ➔ ${url.substring(0, 30)}...`;
                    batchResultsList.appendChild(item);
                } catch (e) {
                    const item = document.createElement('div');
                    item.style.marginBottom = '6px';
                    item.innerHTML = `❌ <span style="color:#ef4444;">Failed</span> ➔ ${url.substring(0, 30)}...`;
                    batchResultsList.appendChild(item);
                }
            }

            batchShortenBtn.disabled = false;
            batchShortenBtn.textContent = 'Shorten All URLs';
            fetchUrls(false);
            showToast('Batch shortening complete!', 'success');
        });
    }

    // Utility Functions
    function createUrlCard(urlData) {
        const template = linkCardTemplate.content.cloneNode(true);
        const card = template.querySelector('.link-card');
        card.dataset.shortCode = urlData.shortCode;
        
        // Date formatting
        const date = new Date(urlData.createdAt);
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        
        // Populate data
        card.querySelector('.card-date').textContent = dateStr;
        card.querySelector('.card-long-url').textContent = urlData.longUrl;

        // TTL badge if expiresAt is present
        const ttlBadge = card.querySelector('.ttl-badge');
        if (urlData.expiresAt) {
            ttlBadge.classList.remove('hidden');
            const expireDate = new Date(urlData.expiresAt);
            const now = new Date();
            const diffMins = Math.max(0, Math.round((expireDate - now) / 60000));
            ttlBadge.textContent = `TTL: ${diffMins}m`;
        }
        
        // Short URL resolution based on current domain
        const shortUrlFull = window.location.origin + '/' + urlData.shortCode;
        const shortUrlEl = card.querySelector('.card-short-url');
        shortUrlEl.textContent = '/' + urlData.shortCode;
        shortUrlEl.href = shortUrlFull;
        
        // Event listeners
        const copyBtn = card.querySelector('.copy-btn');
        copyBtn.addEventListener('click', () => copyToClipboard(shortUrlFull));
        
        const deleteBtn = card.querySelector('.delete-btn');
        deleteBtn.addEventListener('click', () => deleteUrl(urlData.shortCode, card));

        const insightsBtn = card.querySelector('.insights-btn');
        if (insightsBtn) {
            insightsBtn.addEventListener('click', () => {
                if (modalShortCode) modalShortCode.textContent = '/' + urlData.shortCode;
                if (analyticsModal) analyticsModal.classList.remove('hidden');
            });
        }
        
        return card;
    }

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        const toastContainer = document.getElementById('toastContainer');
        toastContainer.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'fadeOut 0.3s ease-out forwards';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            showToast('Copied to clipboard!', 'success');
        }).catch(err => {
            showToast('Failed to copy', 'error');
        });
    }

    function setLoading(isLoading) {
        longUrlInput.disabled = isLoading;
        shortenBtn.disabled = isLoading;
        if (isLoading) {
            btnText.classList.add('hidden');
            loader.classList.remove('hidden');
        } else {
            btnText.classList.remove('hidden');
            loader.classList.add('hidden');
        }
    }

    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            showToast('Copied to clipboard!', 'success');
        } catch (err) {
            // Fallback
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            showToast('Copied to clipboard!', 'success');
        }
    }

    function showToast(message, type = 'success') {
        const toastContainer = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        toastContainer.appendChild(toast);
        
        // Remove after animation completes
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
});
