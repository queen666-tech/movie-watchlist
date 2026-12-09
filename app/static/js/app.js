/* Movie Watchlist frontend: Flask API + dynamic UI templates. */
'use strict';
const $ = id => document.getElementById(id);
let csrfToken = '';
let signedIn = false;
let currentUser = null;
let selectedFilter = 'all';
let watchlistRows = [];
let selectedRecordId = null;
let notificationTimer = null;
const movieCache = new Map();
const addedMovieIds = new Set();
let currentPage = 1;
let totalPages = 1;
let currentMode = 'popular';
let currentQuery = '';
let movieRequestId = 0;

function notify(message, error = false) {
    const target = $('notice');
    if (!target) return;
    clearTimeout(notificationTimer);
    target.className = `alert ${error ? 'alert-danger' : 'alert-info'}`;
    target.textContent = message;
    target.hidden = false;
    notificationTimer = setTimeout(() => {
        target.hidden = true;
    }, error ? 5000 : 3000);
}
async function initializeCsrf() {
    const response = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('Could not initialise session');
    csrfToken = (await response.json()).csrf_token;
}
async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = {...options.headers};
    if (!['GET', 'HEAD'].includes(method)) headers['X-CSRFToken'] = csrfToken;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, { ...options, method, headers, credentials:'same-origin' });
    const data = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`);
    return data;
}
async function refreshIdentity() {
    try {
        const info = await api('/api/auth/me');
        currentUser = info.user;
        signedIn = true;
    } catch (err) { currentUser = null; signedIn = false; }
    const isAuthPage = ['/login', '/register'].includes(window.location.pathname);
    if ($('watchlist-nav')) { $('watchlist-nav').hidden = isAuthPage; }
    if ($('account-nav')) { $('account-nav').hidden = isAuthPage || !signedIn; }
    if ($('login-nav')) { $('login-nav').hidden = isAuthPage || signedIn; }
    if ($('account-name')) {
        $('account-name').textContent = signedIn ? currentUser.username : ''; }
    return signedIn;
}
function movieYear(movie) {return (movie?.release_date || '').slice(0, 4) || '—';}
function movieRating(movie) {
    const rating = Number(movie?.vote_average);
    return Number.isFinite(rating) ? rating.toFixed(1) : '—';
}
function setPoster(img, movie) {
    img.alt = `${movie.title || 'Movie'} poster`;
    if (movie.poster_url) img.src = movie.poster_url;
    else { img.removeAttribute('src'); img.alt = 'Poster unavailable'; }
}
async function loadAddedMovieIds() {
    addedMovieIds.clear();
    if (!signedIn) return;
    const data = await api('/api/watchlist');
    for (const item of data.items || []) { addedMovieIds.add(Number(item.tmdb_id)); }
}
function updateAddButton(button, movieId) {
    const isAdded = addedMovieIds.has(Number(movieId));
    button.disabled = isAdded;
    button.classList.toggle('added-watchlist-btn', isAdded);
    button.innerHTML = isAdded
        ? '<i class="bi bi-check-lg"></i> Added to Watchlist'
        : '<i class="bi bi-plus-lg"></i> Add to Watchlist';
}
function renderMovieCard(movie) {
    const node = $('movie-card-template').content.firstElementChild.cloneNode(true);
    const card = node.querySelector('.movie-card');
    const button = node.querySelector('.add-watchlist-btn');
    card.dataset.movieId = movie.tmdb_id;
    setPoster(node.querySelector('.movie-poster'), movie);
    node.querySelector('.movie-title').textContent = movie.title || 'Untitled';
    node.querySelector('.movie-meta').textContent = `${movieYear(movie)} · ★ ${movieRating(movie)}`;
    button.dataset.movieId = movie.tmdb_id;
    updateAddButton(button, movie.tmdb_id);
    return node;
}
function updatePagination() {
    const pagination = $('movie-pagination');
    if (!pagination) return;
    pagination.hidden = totalPages <= 1;
    $('prev-page').disabled = currentPage <= 1;
    $('next-page').disabled = currentPage >= totalPages;
    const container = $('page-numbers');
    container.replaceChildren();
    const visibleCount = Math.min(3, totalPages);
    const firstPage = Math.max( 1, Math.min(currentPage - 1, totalPages - visibleCount + 1) );
    for (let page = firstPage; page < firstPage + visibleCount; page++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'page-number-btn';
        button.textContent = page;
        if (page === currentPage) { button.classList.add('active'); button.setAttribute('aria-current', 'page'); }
        button.addEventListener('click', () => { if (page !== currentPage) { loadMoviePage(page); } });
        container.appendChild(button);
    }
}
async function loadMoviePage(page = 1) {
    const requestId = ++movieRequestId;
    const path = currentMode === 'popular' ? `/api/movies/popular?page=${page}` : `/api/movies/search?q=${encodeURIComponent(currentQuery)}&page=${page}`;
    try {
        const data = await api(path);
        if (requestId !== movieRequestId) return;
        const movies = Array.isArray(data.results) ? data.results : [];
        currentPage = Number(data.page) || page;
        totalPages = Math.max(1, Math.min(500, Number(data.total_pages) || 1));
        movies.forEach(movie => { movieCache.set(movie.tmdb_id, movie); });
        renderSearchResults(movies);
        $('movie-list-title').textContent = currentMode === 'popular' ? 'Popular Movies' : 'Search Results';
        updatePagination();
        if (!movies.length) {
            $('search-hint').textContent = currentMode === 'popular' ? 'No popular movies available.' : 'No matching movies.';
        }
    } catch (err) {
        if (requestId === movieRequestId) { notify(err.message, true); }
    }
}
function renderSearchResults(movies) {
    const list = $('movie-list');
    if (!list) return;
    list.replaceChildren(...movies.map(renderMovieCard));
    $('search-hint').hidden = movies.length > 0;
    if (!movies.length) $('search-hint').textContent = 'No matching movies.';
}
async function loadPopularMovies() {
    if (!$('movie-list')) return;
    currentMode = 'popular';
    currentQuery = '';
    await loadMoviePage(1);
}
async function searchMovies(event) {
    event.preventDefault();
    const query = $('search-input').value.trim();
    if (!query) return;
    currentMode = 'search';
    currentQuery = query;
    await loadMoviePage(1);
}
async function addToWatchlist(id) {
    if (!signedIn) { notify('Please log in before adding movies.', true); return;}
    if (addedMovieIds.has(Number(id))) return;
    try {
        await api('/api/watchlist', { method: 'POST', body: JSON.stringify({ tmdb_id: Number(id), status: 'planned' }) } );
        addedMovieIds.add(Number(id));
        document.querySelectorAll('.add-watchlist-btn').forEach(button => { if (Number(button.dataset.movieId) === Number(id)) { updateAddButton(button, id); } });
        notify('Added to watchlist!');
    } catch (err) { notify(err.message, true); }
}
function renderWatchlistCard(row) {
    const node = $('watchlist-card-template').content.firstElementChild.cloneNode(true);
    const movie = row.movie || {};
    const card = node.querySelector('.watchlist-card');
    card.dataset.movieId = row.tmdb_id;
    card.dataset.collectionId = row.id;
    setPoster(node.querySelector('.watchlist-poster'), {...movie, title: movie.title || `Movie #${row.tmdb_id}`});
    node.querySelector('.movie-title').textContent = movie.title || `Movie #${row.tmdb_id}`;
    node.querySelector('.movie-year').textContent = movieYear(movie);
    const status = node.querySelector('.movie-status');
    status.textContent = row.status === 'watched' ? 'Watched' : 'Want to Watch';
    status.classList.add(row.status === 'watched' ? 'status-watched' : 'status-planned');
    const rating = node.querySelector('.movie-watchlist-rating');
    rating.hidden = row.rating == null;
    if (row.rating != null) rating.textContent = `★ ${row.rating}/10`;
    const notes = node.querySelector('.movie-notes');
    notes.hidden = !row.notes;
    if (row.notes) notes.textContent = row.notes;
    for (const action of ['edit', 'remove']) {
        const button = node.querySelector(`.${action}-movie-btn`);
        button.dataset.collectionId = row.id;
        button.setAttribute('aria-label', `${action === 'edit' ? 'Edit' : 'Remove'} ${movie.title || 'movie'}`);
    }
    return node;
}
function showWatchlist() {
    if (!$('watchlist')) return;
    const rows = watchlistRows.filter(row => selectedFilter === 'all' || row.status === selectedFilter);
    $('watchlist').replaceChildren(...rows.map(renderWatchlistCard));
    $('watchlist-section').hidden = !watchlistRows.length;
    $('watchlist-filters').hidden = !watchlistRows.length;
    $('watchlist-empty').hidden = Boolean(watchlistRows.length);
    // When a filter has no matches, don't claim the entire watchlist is empty.
    if (watchlistRows.length && !rows.length) {
        const p = document.createElement('p');
        p.className = 'text-secondary col-12';
        p.textContent = 'No movies in this category.';
        $('watchlist').append(p);
    }
}
async function loadWatchlist() {
    if (!$('watchlist')) return;
    if (!signedIn) {
        $('watchlist-logged-out').hidden = false;
        $('watchlist-empty').hidden = true;
        $('watchlist-section').hidden = true;
        $('watchlist-filters').hidden = true;
        return;
    }
    $('watchlist-logged-out').hidden = true;
    try {
        const data = await api('/api/watchlist');
        const items = Array.isArray(data.items) ? data.items : [];
        watchlistRows = await Promise.all(items.map(async row => {
        let movie = movieCache.get(row.tmdb_id);
        if (!movie) {
            try {movie = await api(`/api/movies/${row.tmdb_id}`);movieCache.set(row.tmdb_id, movie);}
            catch (_err) {movie = null;}
        }
        return {...row, movie};
        }));
        showWatchlist();
    } catch (err) { notify(err.message, true); }
}
function openEdit(rowId) {
    const row = watchlistRows.find(x => Number(x.id) === Number(rowId));
    if (!row) return;
    $('collection-id').value = row.id;
    $('movie-status').value = row.status;
    $('movie-rating').value = row.rating == null ? '' : String(row.rating);
    $('movie-notes').value = row.notes || '';
}
async function saveEdit(event) {
    event.preventDefault();
    const rating = $('movie-rating').value;
    try {
        await api(`/api/watchlist/${$('collection-id').value}`, {
        method: 'PATCH',
        body: JSON.stringify({status: $('movie-status').value, rating: rating ? Number(rating) : null, notes: $('movie-notes').value})
        });
        document.activeElement?.blur();
        bootstrap.Modal.getOrCreateInstance($('editMovieModal')).hide();
        notify('Watchlist updated.');
        await loadWatchlist();
    } catch (err) {notify(err.message, true);}
}
async function deleteSelected() {
    if (selectedRecordId == null) return;
    try {
        await api(`/api/watchlist/${selectedRecordId}`, {method: 'DELETE'});
        document.activeElement?.blur();
        bootstrap.Modal.getOrCreateInstance($('removeMovieModal')).hide();
        selectedRecordId = null;
        notify('Movie removed.');
        await loadWatchlist();
    } catch (err) {notify(err.message, true);}
}
async function authSubmit(event, kind) {
    event.preventDefault();
    const prefix = kind === 'register' ? 'register' : 'login';
    const password = $(`${prefix}-password`).value;
    if (kind === 'register' && password !== $('confirm-password').value) {
        notify('Passwords do not match.', true);
        return;
    }
    const body = {email: $(`${prefix}-email`).value, password};
    if (kind === 'register') body.username = $('register-username').value;
    try {
        await api(`/api/auth/${kind}`, {method: 'POST', body: JSON.stringify(body)});
        await initializeCsrf();
        await refreshIdentity();
        window.location.assign('/');
    } catch (err) {notify(err.message, true);}
}
function loadAccount() {
    if (!$('account-username')) return;
    if (!signedIn || !currentUser) { window.location.replace('/login'); return; }
    $('account-username').value = currentUser.username || '';
    $('account-email').textContent = currentUser.email || '—';
}
function setUsernameEditing(editing) {
    const input = $('account-username');
    input.readOnly = !editing;
    $('edit-username-btn').hidden = editing;
    $('save-username-btn').hidden = !editing;
    $('cancel-username-btn').hidden = !editing;
    if (editing) { input.focus(); input.select(); }
}
function cancelUsernameEdit() {
    $('account-username').value = currentUser.username || '';
    setUsernameEditing(false);
}
async function saveUsername() {
    const username = $('account-username').value.trim();
    try {
        const data = await api('/api/auth/username', {
            method: 'PATCH',
            body: JSON.stringify({username})
        });
        currentUser = data.user;
        $('account-username').value = currentUser.username;
        $('account-name').textContent = currentUser.username;
        setUsernameEditing(false);
        notify('Username updated successfully.');
    } catch (err) {
        notify(err.message, true);
    }
}
async function validatePasswordChange(event) {
    event.preventDefault();
    const currentPassword = $('current-password').value;
    const newPassword = $('new-password').value;
    const confirmPassword = $('confirm-new-password').value;
    const error = $('password-error');
    error.hidden = true;
    error.textContent = '';
    if (newPassword !== confirmPassword) {
        error.textContent = 'New passwords do not match.';
        error.hidden = false;
        return;
    }
    if (currentPassword === newPassword) {
        error.textContent = 'New password must be different from your current password.';
        error.hidden = false;
        return;
    }
    try {
        await api('/api/auth/password', {
            method: 'PATCH',
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });

        bootstrap.Modal.getOrCreateInstance($('changePasswordModal')).hide();
        notify('Password updated successfully.');

    } catch (err) {
        error.textContent = err.message;
        error.hidden = false;
    }
}
async function logout() {
    try {
        await api('/api/auth/logout', {method: 'POST'});
        await initializeCsrf();
        await refreshIdentity();
        window.location.assign('/login');
    } catch (err) {notify(err.message, true);}
}
async function start() {
    if ($('search-form')) $('search-form').addEventListener('submit', searchMovies);
    if ($('movie-list')) $('movie-list').addEventListener('click', event => {
        const btn = event.target.closest('.add-watchlist-btn');
        if (btn) addToWatchlist(btn.dataset.movieId);
    });
    if ($('login-form')) $('login-form').addEventListener('submit', event => authSubmit(event, 'login'));
    if ($('register-form')) $('register-form').addEventListener('submit', event => authSubmit(event, 'register'));
    if ($('logout')) $('logout').addEventListener('click', logout);
    if ($('edit-username-btn')) {
        $('edit-username-btn').addEventListener('click', () => { setUsernameEditing(true); });
        $('cancel-username-btn').addEventListener('click', cancelUsernameEdit);
        $('save-username-btn').addEventListener('click', saveUsername);
    }
    if ($('change-password-form')) {
        $('change-password-form').addEventListener('submit', validatePasswordChange);
        $('changePasswordModal').addEventListener('hidden.bs.modal', () => {
            $('change-password-form').reset();
            $('password-error').hidden = true;
            $('password-error').textContent = '';
        });
    }
    if ($('watchlist-nav')) {
        $('watchlist-nav').addEventListener('click', event => {
            if (!signedIn) { event.preventDefault(); window.location.assign('/login'); }
        });
    }
    if ($('watchlist')) {
        $('watchlist').addEventListener('click', event => {
        const edit = event.target.closest('.edit-movie-btn');
        const remove = event.target.closest('.remove-movie-btn');
        if (edit) openEdit(edit.dataset.collectionId);
        if (remove) selectedRecordId = Number(remove.dataset.collectionId);
        });
        for (const btn of document.querySelectorAll('#watchlist-filters [data-filter]')) {
        btn.addEventListener('click', () => {
            selectedFilter = btn.dataset.filter;
            document.querySelectorAll('#watchlist-filters [data-filter]').forEach(b => b.classList.toggle('active', b === btn));
            showWatchlist();
        });
        }
        $('edit-movie-form').addEventListener('submit', saveEdit);
        $('confirm-remove').addEventListener('click', deleteSelected);
    }
    if ($('prev-page')) {
        $('prev-page').addEventListener('click', async () => {
            if (currentPage > 1) { await loadMoviePage(currentPage - 1); }
        });
    }
    if ($('next-page')) {
        $('next-page').addEventListener('click', async () => {
            if (currentPage < totalPages) { await loadMoviePage(currentPage + 1); }
        });
    }
    try {
        await initializeCsrf();
        await refreshIdentity();
        loadAccount();
        if ($('movie-list')) {
            if (signedIn) { await loadAddedMovieIds(); }
            await loadPopularMovies();
        }
        await loadWatchlist();
    } catch (err) { notify(err.message, true); }
}
document.addEventListener('DOMContentLoaded', start);
