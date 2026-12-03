import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDownRight, ArrowRight, Check, ChevronDown, Clock3, Coffee, Heart, LogOut,
  Minus, PackageCheck, Plus, Search, ShoppingBag, Sparkles, Star, Truck, UserRound, X
} from 'lucide-react';
import { api, currency, getToken, imageFor, saveToken } from './api';

const categories = ['All', 'Breakfast', 'Lunch', 'Snacks', 'Beverages'];
const statusSteps = ['Placed', 'Preparing', 'Ready for Pickup', 'Delivered'];

function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [page, setPage] = useState('menu');
  const [products, setProducts] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('canteen-cart') || '[]'); } catch { return []; }
  });
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const notify = useCallback(message => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  const loadMenu = useCallback(async () => {
    try {
      const { products: items } = await api(user?.role === 'admin' ? '/menu/admin/all' : '/menu');
      setProducts(items);
    } catch (e) { setError(e.message); }
  }, [user]);

  const loadStudentData = useCallback(async () => {
    if (!user || user.role !== 'student') return;
    try {
      const [favoriteData, orderData] = await Promise.all([api('/favorites'), api('/orders')]);
      setFavorites(favoriteData.favorites.map(f => f.product?._id).filter(Boolean));
      setOrders(orderData.orders);
    } catch (e) { setError(e.message); }
  }, [user]);

  useEffect(() => { loadMenu(); }, [loadMenu]);

  useEffect(() => {
    if (!getToken()) { setAuthReady(true); return; }
    api('/auth/me').then(({ user: current }) => setUser(current))
      .catch(() => saveToken(null))
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => { localStorage.setItem('canteen-cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { loadStudentData(); }, [loadStudentData]);

  useEffect(() => {
    if (!user || !getToken()) return undefined;
    const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
      auth: { token: getToken() }, transports: ['websocket', 'polling']
    });
    socket.on('order:updated', event => {
      setOrders(current => current.map(order => String(order._id) === String(event.orderId)
        ? { ...order, status: event.status } : order));
      notify(`Order update · ${event.status}`);
    });
    return () => socket.disconnect();
  }, [user, notify]);

  const visibleProducts = useMemo(() => products.filter(product => {
    const matchesCategory = category === 'All' || product.category === category;
    const text = `${product.name} ${product.description} ${(product.ingredients || []).join(' ')}`.toLowerCase();
    return matchesCategory && text.includes(search.toLowerCase());
  }), [products, category, search]);

  const cartTotal = useMemo(() => cart.reduce((total, item) => {
    const product = products.find(p => p._id === item.productId);
    return total + (product ? product.price * item.quantity : 0);
  }, 0), [cart, products]);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const { token, user: current } = await api(`/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: payload });
      saveToken(token); setUser(current); setPage('menu'); document.getElementById('auth-dialog').close(); notify(`Welcome, ${current.name.split(' ')[0]}`);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function signOut() {
    saveToken(null); setUser(null); setFavorites([]); setOrders([]); setPage('menu');
    notify('You have signed out.');
  }

  function updateCart(product, delta) {
    setCart(current => {
      const found = current.find(item => item.productId === product._id);
      if (!found && delta > 0) return [...current, { productId: product._id, quantity: 1 }];
      return current.map(item => item.productId === product._id
        ? { ...item, quantity: Math.max(0, Math.min(50, item.quantity + delta)) } : item)
        .filter(item => item.quantity > 0);
    });
  }

  async function toggleFavorite(product) {
    if (!user) { notify('Sign in to save favorites.'); return; }
    const saved = favorites.includes(product._id);
    try {
      if (saved) {
        await api(`/favorites/${product._id}`, { method: 'DELETE' });
        setFavorites(current => current.filter(id => id !== product._id));
      } else {
        await api(`/favorites/${product._id}`, { method: 'PUT' });
        setFavorites(current => [...current, product._id]);
      }
    } catch (e) { notify(e.message); }
  }

  async function checkout(event) {
    event.preventDefault();
    if (!user) { setCartOpen(false); setAuthMode('login'); notify('Sign in before placing your order.'); return; }
    if (!cart.length) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const { order } = await api('/orders', { method: 'POST', body: {
        items: cart.map(item => ({ productId: item.productId, quantity: item.quantity })),
        paymentMethod: form.get('paymentMethod'),
        note: form.get('note')
      } });
      setCart([]); setCartOpen(false); setPage('orders'); setOrders(current => [order, ...current]);
      notify(form.get('paymentMethod') === 'simulated-online' ? 'Simulated payment complete · order placed' : 'Cash on delivery selected · order placed');
    } catch (e) { notify(e.message); }
    finally { setBusy(false); }
  }

  async function reorder(orderId) {
    try {
      const { items } = await api(`/orders/${orderId}/reorder`, { method: 'POST' });
      setCart(items.map(item => ({ productId: String(item.productId), quantity: item.quantity })));
      setCartOpen(true);
    } catch (e) { notify(e.message); }
  }

  async function postReview(productId, event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    try {
      await api(`/reviews/${productId}`, { method: 'POST', body: {
        rating: Number(fields.get('rating')), comment: fields.get('comment')
      } });
      form.reset();
      notify('Thanks for sharing your review.');
    } catch (e) { notify(e.message); }
  }

  if (!authReady) return <div className="loading-screen"><div className="brand-mark">ct</div><span>Setting the table…</span></div>;

  const admin = user?.role === 'admin';
  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setPage('menu')} aria-label="Common Table home">
          <span className="brand-mark">ct</span><span className="brand-word">common<span>table</span></span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={page === 'menu' ? 'active' : ''} onClick={() => setPage('menu')}>Menu</button>
          {user && !admin && <button className={page === 'favorites' ? 'active' : ''} onClick={() => setPage('favorites')}>Saved</button>}
          {user && !admin && <button className={page === 'orders' ? 'active' : ''} onClick={() => setPage('orders')}>My orders</button>}
          {admin && <button className={page === 'admin' ? 'active' : ''} onClick={() => setPage('admin')}>Admin studio</button>}
        </nav>
        <div className="header-actions">
          {user ? <div className="user-chip"><span className="avatar">{user.name[0]}</span><span className="user-name">{user.name.split(' ')[0]}</span></div>
            : <button className="signin-link" onClick={() => { setAuthMode('login'); document.getElementById('auth-dialog').showModal(); }}>Sign in</button>}
          <button className="icon-button bag-button" onClick={() => setCartOpen(true)} aria-label={`Cart, ${cartCount} items`}>
            <ShoppingBag size={19} /><span className="bag-count">{cartCount}</span>
          </button>
          {user && <button className="icon-button signout-button" onClick={signOut} title="Sign out"><LogOut size={17} /></button>}
        </div>
      </header>

      <main>
        {page === 'menu' && <MenuPage
          user={user} products={visibleProducts} allCount={products.length} category={category}
          search={search} setSearch={setSearch} setCategory={setCategory}
          cart={cart} updateCart={updateCart} favorites={favorites} toggleFavorite={toggleFavorite}
          setAuth={() => { setAuthMode('login'); document.getElementById('auth-dialog').showModal(); }}
        />}
        {page === 'favorites' && <FavoritesPage products={products.filter(p => favorites.includes(p._id))}
          updateCart={updateCart} toggleFavorite={toggleFavorite} favorites={favorites} />}
        {page === 'orders' && <OrdersPage orders={orders} reorder={reorder} postReview={postReview} />}
        {page === 'admin' && admin && <AdminPage notify={notify} products={products} refresh={loadMenu} />}
      </main>

      <footer className="footer">
        <span><span className="footer-mark">ct</span> A little better, every lunch.</span>
        <span>Campus kitchen · made fresh today</span>
      </footer>

      <CartDrawer open={cartOpen} close={() => setCartOpen(false)} cart={cart} products={products}
        updateCart={updateCart} total={cartTotal} checkout={checkout} busy={busy} user={user} />

      <dialog id="auth-dialog" className="auth-dialog" onClose={() => setError('')}>
        <button className="dialog-close" onClick={() => document.getElementById('auth-dialog').close()} aria-label="Close"><X size={20} /></button>
        <div className="dialog-eyebrow">WELCOME TO THE TABLE</div>
        <h2>{authMode === 'login' ? 'Good to see you.' : 'Make yourself at home.'}</h2>
        <p className="muted">{authMode === 'login' ? 'Sign in to order your campus favorites.' : 'Create a student account to get started.'}</p>
        <form className="auth-form" onSubmit={submitAuth}>
          {authMode === 'register' && <label>Your name<input name="name" autoComplete="name" required minLength="2" maxLength="100" /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength="10" maxLength="128" required /></label>
          {error && <div className="inline-error">{error}</div>}
          <button className="primary-button full" disabled={busy}>{busy ? 'One moment…' : authMode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight size={17} /></button>
        </form>
        <p className="switch-auth">{authMode === 'login' ? 'New around here?' : 'Already have an account?'}
          <button onClick={() => { setError(''); setAuthMode(authMode === 'login' ? 'register' : 'login'); }}>
            {authMode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </p>
      </dialog>
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
      {error && page === 'menu' && <div className="toast toast-error">{error}<button onClick={() => setError('')}><X size={16} /></button></div>}
    </div>
  );
}

function MenuPage({ user, products, allCount, category, search, setSearch, setCategory, cart, updateCart, favorites, toggleFavorite, setAuth }) {
  const inCart = id => cart.find(item => item.productId === id)?.quantity || 0;
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow"><span className="eyebrow-dot" /> THE CAMPUS TABLE, REIMAGINED</div>
          <h1>Good food.<br /><em>Good company.</em></h1>
          <p>Freshly made, right here on campus. Find your new favorite, then pick it up warm.</p>
          <a className="hero-link" href="#menu">Explore today's menu <ArrowDownRight size={17} /></a>
        </div>
        <div className="hero-photo">
          <img src={imageFor('Lunch')} alt="Colorful fresh lunch bowl" />
          <div className="photo-tag"><Sparkles size={15} /> Made fresh daily</div>
          <div className="hero-stamp"><span>FRESH</span><span>ON CAMPUS</span></div>
        </div>
        <div className="hero-footnote"><span>01 — 04</span><span>Good things are cooking</span></div>
      </section>

      <section id="menu" className="menu-section">
        <div className="section-heading">
          <div><div className="eyebrow">A LITTLE SOMETHING FOR EVERYONE</div><h2>Today's menu<span className="heading-period">.</span></h2></div>
          <div className="search-box"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find something delicious" /></div>
        </div>
        <div className="menu-toolbar">
          <div className="category-tabs">
            {categories.map(tab => <button key={tab} onClick={() => setCategory(tab)} className={category === tab ? 'selected' : ''}>{tab}</button>)}
          </div>
          <span className="results-count">{products.length} of {allCount} plates</span>
        </div>
        {products.length ? <div className="food-grid">
          {products.map((product, index) => <article className="food-card" key={product._id}>
            <div className="food-image">
              <img src={imageFor(product.category)} alt="" loading="lazy" />
              <span className="category-label">{product.category}</span>
              <button onClick={() => toggleFavorite(product)} className={`favorite-button ${favorites.includes(product._id) ? 'is-favorite' : ''}`} aria-label="Save to favorites"><Heart size={18} fill={favorites.includes(product._id) ? 'currentColor' : 'none'} /></button>
              <span className="card-index">0{(index % 9) + 1}</span>
            </div>
            <div className="food-card-body">
              <div className="food-title-row"><h3>{product.name}</h3><span className="food-price">{currency(product.price)}</span></div>
              <p>{product.description || 'Freshly prepared with care in our campus kitchen.'}</p>
              {!!product.ingredients?.length && <div className="ingredient-line">{product.ingredients.slice(0, 3).join(' · ')}</div>}
              <div className="food-card-bottom">
                <span className="prep-time"><Clock3 size={14} /> {product.prepTime || 15} min</span>
                {user?.role === 'admin' ? <span className="stock-tag">{product.stock} in stock</span> :
                  <div className="add-control">
                    {inCart(product._id) > 0 && <><button onClick={() => updateCart(product, -1)} aria-label="Remove one"><Minus size={15} /></button><span>{inCart(product._id)}</span></>}
                    <button className="add-button" onClick={() => updateCart(product, 1)} disabled={product.stock < 1} aria-label="Add to basket">{product.stock < 1 ? 'Sold out' : inCart(product._id) ? <Plus size={16} /> : 'Add'}{product.stock > 0 && !inCart(product._id) && <Plus size={15} />}</button>
                  </div>}
              </div>
            </div>
          </article>)}
        </div> : <div className="empty-state"><Coffee size={29} /><h3>Nothing on this plate just yet.</h3><p>Try another category or search for something else.</p></div>}
      </section>
      <section className="bottom-note"><span>GOOD FOOD BRINGS US TOGETHER.</span><span>See you at the counter <ArrowRight size={16} /></span></section>
    </>
  );
}

function FavoritesPage({ products, updateCart, toggleFavorite, favorites }) {
  return <section className="content-page"><div className="eyebrow">YOUR LITTLE BLACK BOOK</div><h1>Saved favorites<span className="heading-period">.</span></h1>
    {!products.length ? <div className="empty-state"><Heart size={28} /><h3>Your favorites will live here.</h3><p>Tap the heart on anything that catches your eye.</p></div> :
      <div className="food-grid">{products.map(product => <article className="food-card" key={product._id}><div className="food-image"><img src={imageFor(product.category)} alt="" /><span className="category-label">{product.category}</span><button className="favorite-button is-favorite" onClick={() => toggleFavorite(product)}><Heart size={18} fill="currentColor" /></button></div><div className="food-card-body"><div className="food-title-row"><h3>{product.name}</h3><span className="food-price">{currency(product.price)}</span></div><p>{product.description}</p><div className="food-card-bottom"><span className="prep-time"><Clock3 size={14} /> {product.prepTime} min</span><button className="add-button" onClick={() => updateCart(product, 1)}>Add <Plus size={15} /></button></div></div></article>)}</div>}
  </section>;
}

function OrdersPage({ orders, reorder, postReview }) {
  return <section className="content-page"><div className="eyebrow">FROM OUR KITCHEN TO YOU</div><h1>Your orders<span className="heading-period">.</span></h1>
    {!orders.length ? <div className="empty-state"><PackageCheck size={30} /><h3>No orders on the books yet.</h3><p>Something delicious is only a menu away.</p></div> :
      <div className="orders-list">{orders.map(order => <article className="order-card" key={order._id}>
        <div className="order-card-head"><div><span className="order-number">ORDER · {String(order._id).slice(-7).toUpperCase()}</span><h3>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</h3></div><span className={`status-pill status-${order.status.toLowerCase().replaceAll(' ', '-')}`}>{order.status}</span></div>
        <div className="status-track">{statusSteps.map((step, index) => {
          const current = statusSteps.indexOf(order.status);
          const done = current >= index;
          return <div className={`status-stop ${done ? 'done' : ''}`} key={step}><span className="status-dot">{done ? <Check size={12} /> : index + 1}</span><span>{step}</span></div>;
        })}</div>
        <div className="order-items">{order.items.map((item, index) => <div key={`${item.product}-${index}`}><span>{item.quantity} × {item.name}</span><span>{currency(item.unitPrice * item.quantity)}</span></div>)}</div>
        <div className="order-bottom"><span>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Simulated online'} · <strong>{currency(order.total)}</strong></span><button className="text-button" onClick={() => reorder(order._id)}>Order again <ArrowRight size={15} /></button></div>
        {order.status === 'Delivered' && order.items.map(item => <form className="review-form" key={item.product} onSubmit={e => postReview(item.product, e)}><span>How was {item.name}?</span><select name="rating" defaultValue="5" aria-label={`Rating for ${item.name}`}><option value="5">★★★★★ · Loved it</option><option value="4">★★★★ · Great</option><option value="3">★★★ · Good</option><option value="2">★★ · Okay</option><option value="1">★ · Not for me</option></select><input name="comment" maxLength="1000" placeholder="Leave a note (optional)" /><button className="text-button">Send review</button></form>)}
      </article>)}</div>}
  </section>;
}

function CartDrawer({ open, close, cart, products, updateCart, total, checkout, busy, user }) {
  if (!open) return null;
  return <div className="drawer-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <aside className="cart-drawer" aria-label="Your basket">
      <div className="drawer-head"><div><div className="eyebrow">GOOD CHOICES</div><h2>Your basket<span className="heading-period">.</span></h2></div><button className="icon-button" onClick={close}><X size={20} /></button></div>
      {!cart.length ? <div className="empty-state drawer-empty"><ShoppingBag size={28} /><h3>Your basket is taking a breather.</h3><p>Add something fresh from today's menu.</p><button className="text-button" onClick={close}>Back to menu <ArrowRight size={15} /></button></div> :
        <>
          <div className="cart-items">{cart.map(item => {
            const product = products.find(p => p._id === item.productId);
            if (!product) return null;
            return <div className="cart-item" key={item.productId}><img src={imageFor(product.category)} alt="" /><div className="cart-item-info"><h3>{product.name}</h3><span>{currency(product.price)} each</span><div className="quantity-control"><button onClick={() => updateCart(product, -1)}><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => updateCart(product, 1)}><Plus size={13} /></button></div></div><strong>{currency(product.price * item.quantity)}</strong></div>;
          })}</div>
          <form className="checkout-form" onSubmit={checkout}>
            <label className="field-label">Payment option</label>
            <label className="payment-option"><input type="radio" name="paymentMethod" value="simulated-online" defaultChecked /><span><strong>Online checkout</strong><small>Local demo · no real charge</small></span><span className="radio-dot" /></label>
            <label className="payment-option"><input type="radio" name="paymentMethod" value="cod" /><span><strong>Cash on delivery</strong><small>Pay when you pick up</small></span><span className="radio-dot" /></label>
            <label className="field-label note-label">Note for the kitchen <input name="note" maxLength="500" placeholder="Anything we should know?" /></label>
            <div className="total-row"><span>Estimated total</span><strong>{currency(total)}</strong></div>
            <button className="primary-button full" disabled={busy}>{busy ? 'Placing order…' : user ? 'Place your order' : 'Sign in to order'}<ArrowRight size={17} /></button>
            <div className="checkout-fineprint"><Check size={13} /> Freshly prepared · Pay securely at pickup</div>
          </form>
        </>}
    </aside>
  </div>;
}

function AdminPage({ notify, products, refresh }) {
  const [tab, setTab] = useState('overview');
  const [orders, setOrders] = useState([]);
  const [students, setStudents] = useState([]);
  const [report, setReport] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [dash, stats, categoryData] = await Promise.all([api('/admin/dashboard'), api('/admin/reports'), api('/admin/categories')]);
      setDashboard(dash); setReport(stats);
      setCategories(categoryData.categories);
      const [orderData, studentData] = await Promise.all([api('/orders/admin/all'), api('/admin/students')]);
      setOrders(orderData.orders); setStudents(studentData.students);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function changeStatus(order, status) {
    try {
      const { order: updated } = await api(`/orders/${order._id}/status`, { method: 'PATCH', body: { status } });
      setOrders(current => current.map(value => value._id === updated._id ? updated : value));
      notify(`Order moved to ${status}`);
    } catch (e) { notify(e.message); }
  }

  async function addItem(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.price = Number(payload.price); payload.stock = Number(payload.stock); payload.prepTime = Number(payload.prepTime);
    payload.available = form.elements.available.checked;
    payload.ingredients = payload.ingredients.split(',').map(value => value.trim()).filter(Boolean);
    try {
      await api(editing ? `/menu/${editing._id}` : '/menu', { method: editing ? 'PUT' : 'POST', body: payload });
      form.reset(); setEditing(null); await refresh(); notify(editing ? 'Menu item updated.' : 'Menu item added.');
    } catch (e) { notify(e.message); }
  }

  function startEdit(product) {
    setEditing(product);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteItem(product) {
    if (!window.confirm(`Remove ${product.name} from the menu?`)) return;
    try { await api(`/menu/${product._id}`, { method: 'DELETE' }); await refresh(); notify('Menu item removed.'); }
    catch (e) { notify(e.message); }
  }

  async function toggleCategory(category) {
    try {
      const { category: updated } = await api(`/admin/categories/${encodeURIComponent(category.name)}`, {
        method: 'PUT', body: { active: !category.active }
      });
      setCategories(current => current.map(value => value.name === updated.name ? updated : value));
      notify(`${updated.name} ${updated.active ? 'enabled' : 'paused'}.`);
    } catch (e) { notify(e.message); }
  }

  const nextStatus = status => ({ Placed: 'Preparing', Preparing: 'Ready for Pickup', 'Ready for Pickup': 'Delivered' }[status]);
  return <section className="content-page admin-page">
    <div className="admin-title-row"><div><div className="eyebrow">THE KITCHEN, BEHIND THE SCENES</div><h1>Admin studio<span className="heading-period">.</span></h1></div><span className="admin-badge"><span /> Live workspace</span></div>
    <div className="admin-tabs">{[['overview', 'Overview'], ['menu', 'Menu & stock'], ['orders', 'Orders'], ['students', 'Students']].map(([key, label]) => <button key={key} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>
    {error && <div className="inline-error">{error}</div>}
    {tab === 'overview' && <div className="admin-panel">
      <div className="metric-grid">
        <Metric label="Today's sales" value={currency(report?.today?.sales)} note={`${report?.today?.orderCount || 0} orders today`} icon={<ArrowDownRight size={18} />} />
        <Metric label="Menu items" value={dashboard?.products ?? '—'} note="Across all categories" icon={<Coffee size={18} />} />
        <Metric label="Campus community" value={dashboard?.students ?? '—'} note="Registered students" icon={<UserRound size={18} />} />
        <Metric label="In the kitchen" value={dashboard?.pendingOrders ?? '—'} note="Orders in progress" icon={<Clock3 size={18} />} />
      </div>
      <div className="admin-subhead"><div><div className="eyebrow">THE CROWD PLEASERS</div><h2>Popular this week</h2></div></div>
      <div className="popular-list">{(report?.popularItems || []).map((item, i) => <div key={item._id}><span className="popular-rank">0{i + 1}</span><strong>{item.name}</strong><span>{item.quantity} servings</span></div>)}
        {!report?.popularItems?.length && <p className="muted">Popular items appear here as orders come in.</p>}</div>
    </div>}
    {tab === 'menu' && <div className="admin-panel">
      <div className="admin-subhead"><div><div className="eyebrow">FRESH FROM THE KITCHEN</div><h2>Menu & stock</h2></div><span className="results-count">{products.length} menu items</span></div>
      <form className="add-product-form" key={editing?._id || 'new-product'} onSubmit={addItem}>
        <input name="name" required minLength="2" maxLength="120" placeholder="Dish name" defaultValue={editing?.name || ''} />
        <select name="category" required defaultValue={editing?.category || 'Breakfast'}><option>Breakfast</option><option>Lunch</option><option>Snacks</option><option>Beverages</option></select>
        <input name="price" type="number" min="0" max="100000" step="1" required placeholder="Price (₹)" defaultValue={editing?.price ?? ''} />
        <input name="stock" type="number" min="0" step="1" required placeholder="Stock" defaultValue={editing?.stock ?? ''} />
        <input name="prepTime" type="number" min="1" max="180" required placeholder="Minutes" defaultValue={editing?.prepTime ?? 15} />
        <input name="ingredients" placeholder="Ingredients, comma separated" defaultValue={editing?.ingredients?.join(', ') || ''} />
        <input name="description" placeholder="Short description" maxLength="1000" defaultValue={editing?.description || ''} />
        <label className="availability-check"><input name="available" type="checkbox" defaultChecked={editing ? editing.available : true} /> Available to order</label>
        <button className="primary-button">{editing ? <Check size={16} /> : <Plus size={16} />}{editing ? 'Save changes' : 'Add to menu'}</button>
        {editing && <button type="button" className="cancel-edit" onClick={() => setEditing(null)}>Cancel edit</button>}
      </form>
      <div className="category-management"><span className="field-label">Categories</span>{categories.map(value => <button key={value.name} onClick={() => toggleCategory(value)} className={value.active ? 'category-toggle enabled' : 'category-toggle'}><span />{value.name}<small>{value.active ? 'Visible' : 'Paused'}</small></button>)}</div>
      <div className="admin-table"><div className="table-head"><span>Menu item</span><span>Category</span><span>Price / stock</span><span>Manage</span></div>
        {products.map(product => <div className="table-row" key={product._id}><div className="table-product"><img src={imageFor(product.category)} alt="" /><strong>{product.name}</strong></div><span>{product.category}</span><span className={product.stock < 5 ? 'low-stock' : ''}>{currency(product.price)} · {product.stock}</span><div className="manage-buttons"><button className="edit-button" onClick={() => startEdit(product)}>Edit</button><button className="delete-button" onClick={() => deleteItem(product)} title="Delete menu item"><X size={17} /></button></div></div>)}
      </div>
    </div>}
    {tab === 'orders' && <div className="admin-panel"><div className="admin-subhead"><div><div className="eyebrow">THE ORDER BOARD</div><h2>Orders</h2></div><button className="text-button" onClick={load}>Refresh <ChevronDown size={15} /></button></div>
      {!orders.length ? <p className="muted">No orders yet.</p> : <div className="admin-orders">{orders.map(order => <article key={order._id} className="admin-order-row"><div><span className="order-number">{String(order._id).slice(-7).toUpperCase()} · {order.student?.name || 'Student'}</span><strong>{order.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</strong><small>{new Date(order.createdAt).toLocaleString()} · {currency(order.total)} · {order.paymentMethod === 'cod' ? 'COD' : 'Simulated'}</small></div><div className="admin-order-actions"><span className="status-pill">{order.status}</span>{nextStatus(order.status) && <button className="primary-button compact" onClick={() => changeStatus(order, nextStatus(order.status))}>{nextStatus(order.status)} <ArrowRight size={14} /></button>}{['Placed', 'Preparing'].includes(order.status) && <button className="reject-button" onClick={() => changeStatus(order, 'Rejected')}>Reject</button>}</div></article>)}</div>}
    </div>}
    {tab === 'students' && <div className="admin-panel"><div className="admin-subhead"><div><div className="eyebrow">YOUR CAMPUS COMMUNITY</div><h2>Student accounts</h2></div><span className="results-count">{students.length} students</span></div>
      <div className="student-list">{students.map(student => <div key={student._id}><span className="avatar">{student.name[0]}</span><strong>{student.name}</strong><span>{student.email}</span><small>Joined {new Date(student.createdAt).toLocaleDateString()}</small></div>)}</div>
    </div>}
  </section>;
}

function Metric({ label, value, note, icon }) {
  return <div className="metric-card"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-note">{note}</span></div>;
}

export default App;
