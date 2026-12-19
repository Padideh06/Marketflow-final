import { useState } from 'react'
import headphonesImage from './assets/images/wireless-headphone.jpg'
import mouseImage from './assets/images/gaming-mouse.jpg'
import './App.css'

const products = [
  {
    id: 1,
    productId: 1,
    name: 'Wireless Headphone',
    price: 15,
    category: 'AUDIO / 001',
    description: 'Immersive sound. Zero distractions.',
    code: 'MF-A01',
  },
  {
    id: 2,
    productId: 2,
    name: 'Gaming Mouse',
    price: 20,
    category: 'GAMING / 002',
    description: 'Precision engineered for every move.',
    code: 'MF-G02',
  },
]

function App() {
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const [orderResult, setOrderResult] = useState(null)

  const addToCart = (product) => {
    setCart((currentCart) => {
      const existing = currentCart.find((item) => item.id === product.id)
      if (existing) {
        return currentCart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...currentCart, { ...product, quantity: 1 }]
    })
  }

  const updateQuantity = (id, amount) => {
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + amount } : item,
        )
        .filter((item) => item.quantity > 0),
    )
  }

  const removeItem = (id) => {
    setCart((currentCart) => currentCart.filter((item) => item.id !== id))
  }

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0)

  const handleCheckout = async (event) => {
    event.preventDefault()

    if (cart.length === 0) {
      setCheckoutMessage('Your cart is empty.')
      return
    }

    const formData = new FormData(event.currentTarget)
    const customerName = formData.get('customerName').trim()

    const order = {
      orderId: `MF-${crypto.randomUUID()}`,
      customerName,
      products: cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        price: item.price,
      })),
    }

    try {
      setIsSubmitting(true)
      setCheckoutMessage('')
      setOrderResult(null)

      const response = await fetch(import.meta.env.VITE_MARKETFLOW_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order),
      })

      const result = await response.json()
      setOrderResult(result)
      setCheckoutMessage(result.message || 'The server returned a response.')

      if (result.success === true) {
        setCart([])
      }

      console.log('MarketFlow response:', result)
    } catch (error) {
      console.error('Checkout error:', error)
      setCheckoutMessage('Could not connect to the server. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="navbar">
        <a href="#home" className="logo" aria-label="MarketFlow home">
          MARKET<span>FLOW</span><sup>®</sup>
        </a>

        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#home">Overview</a>
          <a href="#products">Collection</a>
          <a href="#about">Our standard</a>
        </nav>

        <button className="cart-button" onClick={() => setCartOpen(true)}>
          <span className="cart-button-label">BAG</span>
          <span className="cart-count">{String(cartCount).padStart(2, '0')}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-topline">
            <span>INDEPENDENT TECH MARKETPLACE</span>
            <span>EST. 2026 — ONLINE</span>
          </div>
          <div className="hero-content">
            <p className="eyebrow"><span className="status-dot" /> TECHNOLOGY, REDEFINED</p>
            <h1>THE FUTURE<br /><span>IS IN YOUR</span><br />HANDS<span className="hero-period">.</span></h1>
            <div className="hero-bottom">
              <p>Purposeful technology.<br />Selected for the way you move.</p>
              <a href="#products" className="hero-link">EXPLORE THE COLLECTION <span>↘</span></a>
            </div>
          </div>
          <div className="hero-index" aria-hidden="true">MF—001</div>
          <div className="hero-grid-mark" aria-hidden="true">+</div>
        </section>

        <section className="manifesto" id="about">
          <span className="section-index">[ 01 — THE STANDARD ]</span>
          <p>LESS, BUT <span>BETTER.</span><br />TECH THAT EARNS ITS PLACE.</p>
          <span className="manifesto-note">A considered collection of everyday essentials and performance-driven gear.</span>
        </section>

        <section className="products-section" id="products">
          <div className="section-heading">
            <div>
              <p className="eyebrow dark-eyebrow">[ 02 — CURATED HARDWARE ]</p>
              <h2>THE COLLECTION<span>.</span></h2>
            </div>
            <p className="section-aside">FEWER THINGS.<br />BETTER CHOICES.</p>
          </div>

          <div className="product-grid">
            {products.map((product, index) => (
              <article className={`product-card product-card-${index + 1}`} key={product.id}>
                <div className="product-visual">
                  <div className="visual-topline"><span>{product.code}</span><span>0{index + 1} / 02</span></div>
                  <div className="product-image">
                  <img
                  src={product.productId === 1 ? headphonesImage : mouseImage}
                  alt={product.name}
                  />
                  </div>
                  <span className="visual-caption">MARKETFLOW / OBJECT STUDY</span>
                  <span className="visual-plus" aria-hidden="true">+</span>
                </div>
                <div className="product-info">
                  <div className="product-meta"><span>{product.category}</span><span>AVAILABLE NOW</span></div>
                  <h3>{product.name}</h3>
                  <p className="product-description">{product.description}</p>
                  <div className="product-bottom">
                    <strong>${product.price.toFixed(2)}</strong>
                    <button onClick={() => addToCart(product)} className="add-button">
                      ADD TO BAG <span>+</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="closing-strip">
          <span>MARKETFLOW®</span>
          <p>MOVE WITH INTENT.</p>
          <a href="#home">BACK TO TOP ↑</a>
        </section>
      </main>

      <footer className="site-footer">
        <span>© 2026 MARKETFLOW. ALL RIGHTS RESERVED.</span>
        <span>BUILT FOR WHAT'S NEXT.</span>
      </footer>

      {cartOpen && (
        <div className="cart-overlay" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="cart-header">
              <div><p className="drawer-kicker">MARKETFLOW / BAG</p><h2>Your selection<span>.</span></h2></div>
              <button className="close-cart" onClick={() => setCartOpen(false)} aria-label="Close cart">×</button>
            </div>

            {cart.length === 0 ? (
              <div className="empty-cart"><span>—</span><p>Your bag is currently empty.</p><a href="#products" onClick={() => setCartOpen(false)}>EXPLORE COLLECTION ↗</a></div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div className="cart-item" key={item.id}>
                      <div className="cart-item-icon">{item.icon}</div>
                      <div className="cart-item-details">
                        <h3>{item.name}</h3>
                        <p>${item.price.toFixed(2)}</p>
                        <div className="quantity-controls">
                          <button onClick={() => updateQuantity(item.id, -1)} aria-label={`Decrease ${item.name} quantity`}>−</button>
                          <span>{String(item.quantity).padStart(2, '0')}</span>
                          <button onClick={() => updateQuantity(item.id, 1)} aria-label={`Increase ${item.name} quantity`}>+</button>
                        </div>
                      </div>
                      <button className="remove-item" onClick={() => removeItem(item.id)}>REMOVE</button>
                    </div>
                  ))}
                </div>
                <div className="cart-footer">
                  <div className="subtotal"><span>SUBTOTAL</span><strong>${subtotal.toFixed(2)}</strong></div>
                  <p className="drawer-note">Shipping and final totals are confirmed at checkout.</p>
                  <button className="checkout-button" onClick={() => { setCartOpen(false); setCheckoutOpen(true) }}>CONTINUE TO CHECKOUT <span>↗</span></button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <div className="checkout-overlay" onClick={() => !isSubmitting && setCheckoutOpen(false)}>
          <div className="checkout-panel" onClick={(event) => event.stopPropagation()}>
            <div className="cart-header">
              <div><p className="drawer-kicker">MARKETFLOW / SECURE CHECKOUT</p><h2>Almost yours<span>.</span></h2></div>
              <button className="close-cart" onClick={() => setCheckoutOpen(false)} disabled={isSubmitting} aria-label="Close checkout">×</button>
            </div>
            <p className="checkout-description">One last detail. Tell us where to address your order.</p>

            <form className="checkout-form" onSubmit={handleCheckout}>
              <label htmlFor="customerName">FULL NAME</label>
              <input id="customerName" name="customerName" type="text" placeholder="Your full name" required />

              <div className="checkout-summary">
                <div className="summary-heading"><h3>ORDER SUMMARY</h3><span>{String(cartCount).padStart(2, '0')} ITEMS</span></div>
                {cart.map((item) => (
                  <div className="summary-item" key={item.id}>
                    <span>{item.name} × {item.quantity}</span>
                    <strong>${(item.price * item.quantity).toFixed(2)}</strong>
                  </div>
                ))}
                <div className="subtotal"><span>TOTAL</span><strong>${subtotal.toFixed(2)}</strong></div>
              </div>

              <button type="submit" className="checkout-button" disabled={isSubmitting}>
                {isSubmitting ? 'PROCESSING ORDER…' : 'PLACE ORDER'} <span>↗</span>
              </button>
              {checkoutMessage && <p className="checkout-message">{checkoutMessage}</p>}
            </form>

            {orderResult && (
              <div className={`order-result ${orderResult.success ? 'success' : 'failure'}`}>
                <h3>{orderResult.success ? '✓ ORDER CONFIRMED' : 'ORDER NOT COMPLETED'}</h3>
                <p>{orderResult.message}</p>
                {orderResult.orderId && <p>ORDER ID: {orderResult.orderId}</p>}
                {orderResult.transactionId && <p>TRANSACTION: {orderResult.transactionId}</p>}
                {orderResult.status && <p>STATUS: {orderResult.status}</p>}
                {orderResult.paymentStatus && <p>PAYMENT: {orderResult.paymentStatus}</p>}
                {orderResult.errors && <p>DETAILS: {JSON.stringify(orderResult.errors)}</p>}
                {orderResult.unavailableProducts && <p>UNAVAILABLE: {JSON.stringify(orderResult.unavailableProducts)}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
