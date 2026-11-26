            (() => {
                const clearRestoredTextSelection = () => {
                    const selection = window.getSelection();
                    if (selection && selection.rangeCount > 0) {
                        selection.removeAllRanges();
                    }
                };

                clearRestoredTextSelection();
                window.addEventListener('pageshow', clearRestoredTextSelection);

                const chatConfig = document.getElementById('channelChatConfig');
                if (!chatConfig) return;

                const channelId = Number(chatConfig.dataset.channelId);
                const currentUserId = Number(chatConfig.dataset.currentUserId);
                const canModerate = chatConfig.dataset.canModerate === 'true';
                const messagesList = document.getElementById('messagesList');
                const feed = document.getElementById('chatFeedContainer');
                const form = document.getElementById('messageForm');
                const input = document.getElementById('messageInput');
                const error = document.getElementById('messageError');
                const sendButton = document.getElementById('sendMessageButton');
                const apiBaseUrl = new URL(chatConfig.dataset.apiBaseUrl);
                if (window.location.protocol === 'https:' && apiBaseUrl.protocol === 'http:' && apiBaseUrl.hostname === 'localhost') {
                    apiBaseUrl.protocol = 'https:';
                    apiBaseUrl.port = '7177';
                }
                const apiBase = apiBaseUrl.toString();
                const actionModal = document.getElementById('chatActionModal');
                const modalTitle = document.getElementById('chatModalTitle');
                const modalDescription = document.getElementById('chatModalDescription');
                const modalInput = document.getElementById('chatModalInput');
                const modalCancel = document.getElementById('chatModalCancel');
                const modalConfirm = document.getElementById('chatModalConfirm');

                function openActionModal(options) {
                    return new Promise(resolve => {
                        modalTitle.textContent = options.title;
                        modalDescription.textContent = options.description || '';
                        modalInput.hidden = !options.input;
                        modalInput.value = options.value || '';
                        modalInput.rows = options.multiline ? 5 : 1;
                        modalConfirm.textContent = options.confirmText || 'Confirm';
                        modalConfirm.classList.toggle('danger', Boolean(options.danger));
                        actionModal.hidden = false;

                        const inputKeydown = event => {
                            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
                                event.preventDefault();
                                finish(options.input ? modalInput.value : true);
                            }

                            if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                finish(null);
                            }
                        };

                        const finish = result => {
                            actionModal.hidden = true;
                            modalCancel.removeEventListener('click', cancel);
                            modalConfirm.removeEventListener('click', confirm);
                            actionModal.removeEventListener('click', backdropClick);
                            document.removeEventListener('keydown', escapeKey);
                            modalInput.removeEventListener('keydown', inputKeydown);
                            resolve(result);
                        };

                        const cancel = () => finish(null);
                        const confirm = () => finish(options.input ? modalInput.value : true);
                        const backdropClick = event => {
                            if (event.target === actionModal) cancel();
                        };
                        const escapeKey = event => {
                            if (event.key === 'Escape') cancel();
                        };

                        modalCancel.addEventListener('click', cancel);
                        modalConfirm.addEventListener('click', confirm);
                        actionModal.addEventListener('click', backdropClick);
                        document.addEventListener('keydown', escapeKey);

                        if (options.input) {
                            modalInput.addEventListener('keydown', inputKeydown);
                            modalInput.focus();
                            modalInput.setSelectionRange(modalInput.value.length, modalInput.value.length);
                        } else {
                            document.addEventListener('keydown', event => {
                                if (event.key === 'Enter' && !event.isComposing) {
                                    event.preventDefault();
                                    finish(true);
                                }
                            }, { once: true });
                            modalConfirm.focus();
                        }
                    });
                }

                function formatTime(value) {
                    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                }

                function renderMessage(message) {
                    const existing = messagesList.querySelector(`[data-message-id="${message.id}"]`);

                    if (existing) {
                        existing.dataset.userId = message.userId;
                        existing.dataset.sentAt = message.sentAt;
                        const content = existing.querySelector('[data-message-content]');
                        const editedAt = message.editedAt ?? message.EditedAt ?? null;
                        existing.dataset.rawContent = message.content;
                        content.textContent = message.content;

                        if (editedAt) {
                            const label = document.createElement('span');
                            label.className = 'message-edited-inline';
                            label.textContent = '(edited)';
                            content.append(label);
                        }

                        applyMessageGrouping();
                        return;
                    }

                    document.getElementById('emptyNotice')?.remove();

                    const own = Number(message.userId) === currentUserId;
                    const article = document.createElement('article');
                    article.className = `chat-message-row ${own ? 'own-message' : ''}`;
                    article.dataset.messageId = message.id;
                    article.dataset.userId = message.userId;
                    article.dataset.sentAt = message.sentAt;
                    article.dataset.rawContent = message.content;

                    const bubble = document.createElement('div');
                    bubble.className = `chat-message-bubble ${own ? 'own' : ''}`;

                    const sender = document.createElement('div');
                    sender.className = 'chat-message-sender';
                    sender.append(document.createTextNode(message.username + ' '));

                    const time = document.createElement('time');
                    time.className = 'chat-message-time';
                    time.dateTime = message.sentAt;
                    time.textContent = formatTime(message.sentAt);
                    sender.append(time);

                    const editedAt = message.editedAt ?? message.EditedAt ?? null;
                    const content = document.createElement('div');
                    content.className = 'chat-message-text';
                    content.dataset.messageContent = '';
                    content.append(document.createTextNode(message.content));

                    if (editedAt) {
                        const edited = document.createElement('span');
                        edited.className = 'message-edited-inline';
                        edited.textContent = '(edited)';
                        content.append(edited);
                    }

                    bubble.append(sender, content);

                    if (own || canModerate) {
                        const actions = document.createElement('div');
                        actions.className = 'message-actions';

                        const menuTrigger = document.createElement('button');
                        menuTrigger.type = 'button';
                        menuTrigger.className = 'message-menu-trigger';
                        menuTrigger.setAttribute('aria-label', 'Message options');
                        menuTrigger.setAttribute('aria-expanded', 'false');
                        menuTrigger.textContent = '···';

                        const menu = document.createElement('div');
                        menu.className = 'message-menu';
                        menu.hidden = true;

                        const editButton = document.createElement('button');
                        editButton.type = 'button';
                        editButton.dataset.editMessage = message.id;
                        editButton.textContent = 'Edit message';

                        const deleteButton = document.createElement('button');
                        deleteButton.type = 'button';
                        deleteButton.className = 'danger';
                        deleteButton.dataset.deleteMessage = message.id;
                        deleteButton.textContent = 'Delete message';

                        menu.append(editButton, deleteButton);
                        actions.append(menuTrigger, menu);
                        article.append(bubble, actions);
                    } else {
                        article.append(bubble);
                    }

                    messagesList.append(article);
                    applyMessageGrouping();
                    feed.scrollTop = feed.scrollHeight;
                }

                function applyMessageGrouping() {
                    const articles = [...messagesList.querySelectorAll('.chat-message-row')];
                    let previous = null;

                    articles.forEach(article => {
                        const sameUser = previous && previous.dataset.userId === article.dataset.userId;
                        const previousTime = previous ? new Date(previous.dataset.sentAt).getTime() : 0;
                        const currentTime = new Date(article.dataset.sentAt).getTime();
                        const closeInTime = previous && currentTime - previousTime <= 5 * 60 * 1000;
                        article.classList.toggle('message-grouped', Boolean(sameUser && closeInTime));
                        previous = article;
                    });
                }

                applyMessageGrouping();

                let cachedAuthToken = null;

                async function getAuthToken() {
                    if (cachedAuthToken) return cachedAuthToken;
                    const tokenResponse = await fetch('/account/token', { credentials: 'same-origin' });
                    if (!tokenResponse.ok) {
                        throw new Error('Je sessie is verlopen. Log opnieuw in.');
                    }
                    const payload = await tokenResponse.json();
                    cachedAuthToken = payload.token;
                    return cachedAuthToken;
                }

                async function apiRequest(url, options = {}) {
                    const token = await getAuthToken();
                    const response = await fetch(new URL(url, apiBase), {
                        ...options,
                        credentials: 'include',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`,
                            ...(options.headers || {})
                        }
                    });

                    if (response.status === 401) {
                        cachedAuthToken = null;
                    }

                    if (!response.ok) {
                        const body = await response.json().catch(() => null);
                        const detail = body?.message || body?.title || `Request failed (${response.status}).`;
                        throw new Error(detail);
                    }

                    return response.status === 204 ? null : response.json();
                }

                form.addEventListener('submit', async event => {
                    event.preventDefault();
                    const content = input.value.trim();
                    if (!content) {
                        error.textContent = 'A message cannot be empty.';
                        input.focus();
                        return;
                    }

                    sendButton.disabled = true;
                    error.textContent = '';

                    try {
                        const message = await apiRequest(`api/messages/channel/${channelId}`, {
                            method: 'POST',
                            body: JSON.stringify({ content })
                        });

                        if (!messagesList.querySelector(`[data-message-id="${message.id}"]`)) {
                            renderMessage(message);
                        }

                        input.value = '';
                        resizeMessageInput();
                    } catch (exception) {
                        error.textContent = exception.message;
                    } finally {
                        sendButton.disabled = false;
                        input.focus();
                    }
                });

                function resizeMessageInput() {
                    input.style.height = 'auto';
                    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
                    input.style.overflowY = input.scrollHeight > 180 ? 'auto' : 'hidden';
                }

                input.addEventListener('input', resizeMessageInput);
                input.addEventListener('keydown', event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
                        event.preventDefault();
                        form.requestSubmit();
                    }
                });
                resizeMessageInput();

                messagesList.addEventListener('click', async event => {
                    const menuTrigger = event.target.closest('.message-menu-trigger');
                    if (menuTrigger) {
                        const actions = menuTrigger.closest('.message-actions');
                        const menu = actions.querySelector('.message-menu');
                        document.querySelectorAll('.message-menu').forEach(otherMenu => {
                            if (otherMenu !== menu) otherMenu.hidden = true;
                        });
                        menu.hidden = !menu.hidden;
                        menu.classList.remove('opens-up');

                        if (!menu.hidden) {
                            const feedBounds = feed.getBoundingClientRect();
                            const menuBounds = menu.getBoundingClientRect();
                            const triggerBounds = menuTrigger.getBoundingClientRect();
                            const spaceBelow = feedBounds.bottom - triggerBounds.bottom;
                            const spaceAbove = triggerBounds.top - feedBounds.top;

                            if (spaceBelow < menuBounds.height + 12 && spaceAbove > menuBounds.height + 12) {
                                menu.classList.add('opens-up');
                            }
                        }

                        menuTrigger.setAttribute('aria-expanded', String(!menu.hidden));
                        return;
                    }

                    const editButton = event.target.closest('[data-edit-message]');
                    const deleteButton = event.target.closest('[data-delete-message]');

                    if (editButton) {
                        editButton.closest('.message-menu').hidden = true;
                        const article = editButton.closest('[data-message-id]');
                        const currentContent = article.dataset.rawContent ?? article.querySelector('[data-message-content]').textContent;
                        const updatedContent = await openActionModal({
                            title: 'Edit message',
                            description: 'Make changes to your message.',
                            input: true,
                            multiline: true,
                            value: currentContent,
                            confirmText: 'Save changes'
                        });
                        if (updatedContent === null) return;
                        if (!updatedContent.trim()) {
                            error.textContent = 'A message cannot be empty.';
                            return;
                        }

                        try {
                            const message = await apiRequest(`api/messages/${editButton.dataset.editMessage}`, {
                                method: 'PUT',
                                body: JSON.stringify({ content: updatedContent })
                            });
                            renderMessage(message);
                            error.textContent = '';
                            input.focus();
                            input.setSelectionRange(input.value.length, input.value.length);
                        } catch (exception) {
                            error.textContent = exception.message;
                        }
                    }

                    if (deleteButton) {
                        deleteButton.closest('.message-menu').hidden = true;
                        const confirmed = await openActionModal({
                            title: 'Delete message?',
                            description: 'This message will be permanently deleted.',
                            confirmText: 'Delete message',
                            danger: true
                        });
                        if (!confirmed) return;

                        try {
                            await apiRequest(`api/messages/${deleteButton.dataset.deleteMessage}`, { method: 'DELETE' });
                            document.querySelector(`[data-message-id="${deleteButton.dataset.deleteMessage}"]`)?.remove();
                            error.textContent = '';
                            input.focus();
                            input.setSelectionRange(input.value.length, input.value.length);
                            if (!messagesList.querySelector('[data-message-id]')) {
                                const empty = document.createElement('div');
                                empty.className = 'empty-room-text';
                                empty.id = 'emptyNotice';
                                empty.textContent = 'There are no messages yet. Start the conversation!';
                                messagesList.append(empty);
                            }
                        } catch (exception) {
                            error.textContent = exception.message;
                        }
                    }
                });

                document.addEventListener('click', event => {
                    if (!event.target.closest('.message-actions')) {
                        document.querySelectorAll('.message-menu').forEach(menu => menu.hidden = true);
                        document.querySelectorAll('.message-menu-trigger').forEach(trigger => trigger.setAttribute('aria-expanded', 'false'));
                    }
                });

                if (window.signalR) {
                    const connection = new signalR.HubConnectionBuilder()
                        .withUrl(new URL('hubs/chat', apiBase).toString(), {
                            accessTokenFactory: () => getAuthToken()
                        })
                        .withAutomaticReconnect()
                        .build();

                    connection.on('MessageReceived', message => {
                        if (message.channelId === channelId) renderMessage(message);
                    });

                    connection.on('MessageUpdated', message => {
                        if (message.channelId === channelId) renderMessage(message);
                    });

                    connection.on('MessageDeleted', messageId => {
                        document.querySelector(`[data-message-id="${messageId}"]`)?.remove();
                    });

                    connection.onreconnected(async () => {
                        await connection.invoke('JoinChannel', channelId);
                    });

                    async function connectToChannel() {
                        try {
                            await connection.start();
                            await connection.invoke('JoinChannel', channelId);
                        } catch {
                            error.textContent = 'Realtime verbinding niet beschikbaar. Messages worden nog wel opgeslagen.';
                            setTimeout(connectToChannel, 5000);
                        }
                    }

                    connectToChannel();
                } else {
                    error.textContent = 'Realtime chat could not be loaded. Check your connection.';
                }

                document.querySelectorAll('[data-edit-channel]').forEach(button => {
                    button.addEventListener('click', async () => {
                        const currentName = button.dataset.channelName;
                        const name = await openActionModal({
                            title: 'Edit channel',
                            description: 'Choose a new name for this text channel.',
                            input: true,
                            value: currentName,
                            confirmText: 'Save changes'
                        });
                        if (name === null) return;

                        const normalizedName = name.trim().replace(/^#+/, '');
                        if (!normalizedName) {
                            error.textContent = 'Channel name cannot be empty.';
                            return;
                        }

                        button.disabled = true;
                        try {
                            await apiRequest(`api/channels/${button.dataset.editChannel}`, {
                                method: 'PUT',
                                body: JSON.stringify({ name: normalizedName })
                            });
                            window.location.reload();
                        } catch (exception) {
                            error.textContent = exception.message;
                            button.disabled = false;
                        }
                    });
                });

                document.querySelectorAll('[data-delete-channel]').forEach(button => {
                    button.addEventListener('click', async () => {
                        const confirmed = await openActionModal({
                            title: 'Delete channel?',
                            description: 'This channel and all its messages will be permanently deleted.',
                            confirmText: 'Delete channel',
                            danger: true
                        });
                        if (!confirmed) return;

                        button.disabled = true;
                        try {
                            await apiRequest(`api/channels/${button.dataset.deleteChannel}`, {
                                method: 'DELETE'
                            });
                            window.location.href = '/';
                        } catch (exception) {
                            error.textContent = exception.message;
                            button.disabled = false;
                        }
                    });
                });

                document.querySelectorAll('[data-create-channel]').forEach(button => {
                    button.addEventListener('click', async () => {
                        const name = await openActionModal({
                            title: 'Create text channel',
                            description: 'Choose a name for your new text channel.',
                            input: true,
                            confirmText: 'Create channel'
                        });
                        if (name === null) return;
                        const normalizedName = name.trim().replace(/^#+/, '');
                        if (!normalizedName) {
                            error.textContent = 'Channel name cannot be empty.';
                            return;
                        }

                        button.disabled = true;
                        try {
                            const channel = await apiRequest('api/channels', {
                                method: 'POST',
                                body: JSON.stringify({
                                    serverId: Number(button.dataset.serverId),
                                    name: normalizedName
                                })
                            });
                            window.location.href = `/?channelId=${encodeURIComponent(channel.id)}`;
                        } catch (exception) {
                            error.textContent = exception.message;
                            button.disabled = false;
                        }
                    });
                });

                feed.scrollTop = feed.scrollHeight;
            })();
        