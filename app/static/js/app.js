/* Minimal English frontend demo for Member A. All persistent actions use Flask JSON APIs. */
const $ = id => document.getElementById(id);
let csrfToken = '';
let signedIn = false;
const movieCache = new Map();

function notify(text, error = false) {
  const el = $('notice');
  el.className = `alert ${error ? 'alert-danger' : 'alert-info'}`;
  el.textContent = text;
}

async function initializeCsrf() {
  const response = await fetch('/api/auth/csrf', {credentials: 'same-origin'});
  if (!response.ok) throw new Error('Could not start a session');
  csrfToken = (await response.json()).csrf_token;
}

async function api(path, options = {}) {
  const method = options.method || 'GET';
  const headers = {...options.headers};
  if (!['GET', 'HEAD'].includes(method.toUpperCase())) headers['X-CSRFToken'] = csrfToken;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {credentials:'same-origin', ...options, method, headers});
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`);
  return data;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, className, onClick) {
  const node = element('button', className, text);
  node.type = 'button'; node.addEventListener('click', onClick); return node;
}

function drawSearchResults(movies) {
  const container = $('search-results'); container.replaceChildren();
  for (const movie of movies) {
    if (movie.tmdb_id) movieCache.set(movie.tmdb_id, movie);
    const col = element('div', 'col'); const card = element('div', 'film-card');
    if (movie.poster_url) {const img = element('img'); img.src=movie.poster_url; img.alt=`Poster for ${movie.title}`; img.loading='lazy'; card.append(img);}
    const content = element('div', 'content');
    content.append(element('h3', '', movie.title || 'Untitled'));
    content.append(element('div','muted', `${(movie.release_date || '').slice(0,4)} • TMDB ${movie.vote_average?.toFixed?.(1) ?? '—'}`));
    content.append(button('Add to Watchlist','btn btn-accent btn-sm mt-auto',async()=>{
      if(!signedIn){notify('Please sign in before adding movies.',true);return;}
      try{await api('/api/watchlist',{method:'POST',body:JSON.stringify({tmdb_id:movie.tmdb_id,status:'planned'})});notify('Added to watchlist!');await loadWatchlist();}
      catch(err){notify(err.message,true);}
    }));
    card.append(content);col.append(card);container.append(col);
  }
  if (!movies.length) container.append(element('p','text-muted','No matching movies.'));
}

async function searchMovies(event) {
  event.preventDefault();
  const q = $('search-term').value.trim(); if(!q) return;
  notify('Searching TMDB…');
  try { const data=await api(`/api/movies/search?q=${encodeURIComponent(q)}`);drawSearchResults(data.results);notify(`Found ${data.total_results} result(s).`); }
  catch(err){notify(err.message,true);}
}

function movieForm(row, movie) {
  const col=element('div','col');const card=element('div','surface p-3 h-100');
  card.append(element('h3','h6',movie?.title || `TMDB Movie #${row.tmdb_id}`));
  card.append(element('div','small text-muted mb-3',`ID ${row.tmdb_id} • ${movie?.release_date?.slice(0,4) || 'Movie saved'}`));
  const status=element('select','form-select form-select-sm mb-2');
  for(const option of ['planned','watched']) {const node=element('option','',option);node.value=option;node.selected=row.status===option;status.append(node);}
  status.setAttribute('aria-label','Watch status');
  const rating=element('input','form-control form-control-sm mb-2');rating.type='number';rating.min='1';rating.max='10';rating.placeholder='Personal rating 1–10';rating.value=row.rating ?? '';
  rating.setAttribute('aria-label','Personal rating');
  const notes=element('textarea','form-control form-control-sm mb-3');notes.maxLength=1000;notes.placeholder='Notes';notes.value=row.notes || '';
  notes.setAttribute('aria-label','Personal notes');
  const controls=element('div','d-flex gap-2');
  controls.append(button('Save','btn btn-accent btn-sm',async()=>{
    try{
      const val=rating.value.trim();
      await api(`/api/watchlist/${row.id}`,{method:'PATCH',body:JSON.stringify({status:status.value,rating:val===''?null:Number(val),notes:notes.value})});
      notify('Watchlist updated.');await loadWatchlist();
    }catch(err){notify(err.message,true);}
  }));
  controls.append(button('Delete','btn btn-outline-danger btn-sm',async()=>{
    if(!confirm('Remove this movie from your watchlist?'))return;
    try{await api(`/api/watchlist/${row.id}`,{method:'DELETE'});notify('Movie removed.');await loadWatchlist();}
    catch(err){notify(err.message,true);}
  }));
  card.append(status,rating,notes,controls);col.append(card);return col;
}

async function loadWatchlist() {
  const panel=$('watchlist-results');panel.replaceChildren();
  if(!signedIn){$('watchlist-hint').hidden=false;$('watchlist-count').textContent='0 movies';return;}
  try{
    const data=await api('/api/watchlist');
    $('watchlist-count').textContent=`${data.count} movie(s)`;
    $('watchlist-hint').hidden=data.count!==0;
    if(data.count===0)$('watchlist-hint').textContent='Your watchlist is empty. Search for a movie above.';
    const cards=await Promise.all(data.items.map(async row=>{
      let movie=movieCache.get(row.tmdb_id);
      if(!movie){try{movie=await api(`/api/movies/${row.tmdb_id}`);movieCache.set(row.tmdb_id,movie);}catch(_e){movie=null;}}
      return movieForm(row,movie);
    }));
    panel.replaceChildren(...cards);
  }catch(err){notify(err.message,true);}
}

async function refreshIdentity() {
  try{
    const info=await api('/api/auth/me'); signedIn=true;
    $('whoami').textContent=`Hello, ${info.user.username}`;
    $('account-panel').hidden=true; $('logout').hidden=false;
  }catch(_err){signedIn=false;$('whoami').textContent='Not signed in';$('account-panel').hidden=false;$('logout').hidden=true;}
  await loadWatchlist();
}

async function authSubmit(event, kind){
  event.preventDefault();
  const prefix=kind==='register'?'register':'login';
  const body={email:$(`${prefix}-email`).value,password:$(`${prefix}-password`).value};
  if(kind==='register')body.username=$('register-name').value;
  try{
    await api(`/api/auth/${kind}`,{method:'POST',body:JSON.stringify(body)});
    await initializeCsrf();await refreshIdentity();notify(kind==='register'?'Account created!':'Signed in!');
  }catch(err){notify(err.message,true);}
}

async function start(){
  $('search-form').addEventListener('submit',searchMovies);
  $('login-form').addEventListener('submit',e=>authSubmit(e,'login'));
  $('register-form').addEventListener('submit',e=>authSubmit(e,'register'));
  $('logout').addEventListener('click',async()=>{try{await api('/api/auth/logout',{method:'POST'});await initializeCsrf();await refreshIdentity();notify('Signed out.');}catch(err){notify(err.message,true);}});
  try{await initializeCsrf();await refreshIdentity();}
  catch(err){notify(err.message,true);}
}
start();
