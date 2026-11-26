// StudyCord Global Site Script
// Synchroniseert gebruikersprofiel, avatar en beschikbaarheidsstatus in de topbar en sidebar

(function () {
    const API_URL = 'http://localhost:5065/api/profile';

    function getStatusColor(status) {
        switch ((status || '').toLowerCase()) {
            case 'online': return '#22c55e';
            case 'afwezig': return '#f59e0b';
            case 'niet storen': return '#ef4444';
            case 'onzichtbaar': return '#6b7280';
            default: return '#22c55e';
        }
    }

    function syncUserProfile() {
        fetch(API_URL)
            .then(res => {
                if (!res.ok) throw new Error('Network response not ok: ' + res.status);
                return res.json();
            })
            .then(profile => {
                if (!profile) return;

                const username = profile.username || 'Fadi';
                const initial = username.charAt(0).toUpperCase();
                const status = profile.availabilityStatus || 'Online';
                const customStatus = profile.customStatus || status;
                const statusColor = getStatusColor(status);

                // 1. Topbar Elements
                const topbarUsername = document.getElementById('topbarUsername');
                if (topbarUsername) topbarUsername.textContent = username;

                const topbarStatusDot = document.getElementById('topbarStatusDot');
                if (topbarStatusDot) {
                    topbarStatusDot.style.backgroundColor = statusColor;
                    topbarStatusDot.title = 'Status: ' + status;
                }

                const topbarAvatar = document.getElementById('topbarAvatarContainer');
                if (topbarAvatar) {
                    if (profile.avatarUrl) {
                        const fullUrl = profile.avatarUrl.startsWith('http') ? profile.avatarUrl : 'http://localhost:5065' + profile.avatarUrl;
                        topbarAvatar.innerHTML = `<img src="${fullUrl}" alt="${username}" />`;
                    } else {
                        topbarAvatar.textContent = initial;
                    }
                }

                // 2. Sidebar Elements
                const sidebarUsername = document.getElementById('sidebarUsername');
                if (sidebarUsername) sidebarUsername.textContent = username;

                const sidebarUserStatus = document.getElementById('sidebarUserStatus');
                if (sidebarUserStatus) sidebarUserStatus.textContent = customStatus;

                const sidebarStatusDot = document.getElementById('sidebarStatusDot');
                if (sidebarStatusDot) {
                    sidebarStatusDot.style.backgroundColor = statusColor;
                    sidebarStatusDot.title = 'Status: ' + status;
                }

                const sidebarAvatar = document.getElementById('sidebarAvatarContainer');
                if (sidebarAvatar) {
                    if (profile.avatarUrl) {
                        const fullUrl = profile.avatarUrl.startsWith('http') ? profile.avatarUrl : 'http://localhost:5065' + profile.avatarUrl;
                        sidebarAvatar.innerHTML = `<img src="${fullUrl}" alt="${username}" />`;
                    } else {
                        sidebarAvatar.textContent = initial;
                    }
                }
            })
            .catch(err => {
                // Stille fallback indien de backend even herstart
                console.warn('StudyCord profile sync notice:', err.message);
            });
    }

    document.addEventListener('DOMContentLoaded', syncUserProfile);
})();
