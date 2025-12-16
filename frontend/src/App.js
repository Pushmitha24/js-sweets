import { useState, useEffect } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { QRCodeCanvas } from "qrcode.react";
const [token, setToken] = useState("");


// API base (use Netlify env var REACT_APP_API_URL in production)
const API = process.env.REACT_APP_API_URL || "http://localhost:5000";


const GST_RATE = 0.05;

function App() {
  const [page, setPage] = useState("landing");
  const [role, setRole] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sweets, setSweets] = useState([]);
  const [qty, setQty] = useState({});
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);

  useEffect(() => {
    if (page === "shop" || page === "admin") fetchSweets();
  }, [page]);

  const fetchSweets = async () => {
    try {
      const res = await fetch(`${API}/sweets`);
      const data = await res.json();
      setSweets(data);
    } catch (err) {
      console.error("Error fetching sweets:", err);
      setSweets([]);
    }
  };

  // ---------- LOGIN ----------
 const login = async () => {
  if (!role) return alert("Select Customer or Admin");

  if (role === "admin") {
    try {
      const res = await fetch(`${API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      if (!res.ok) throw new Error();

      const data = await res.json();
      setToken(data.token);   // ✅ SAVE TOKEN
      setPage("admin");
    } catch {
      alert("Invalid admin credentials");
    }
  } else {
    if (!username || !email || !phone) return alert("Enter all details");
    setPage("shop");
  }
};

  const logout = () => {
    setPage("landing");
    setUsername("");
    setPassword("");
    setEmail("");
    setPhone("");
    setRole("");
    setCart([]);
  };

  // ---------- CUSTOMER ACTIONS ----------
  const addToCart = (s) => {
    const q = qty[s._id];
    if (!q || q <= 0) return alert("Enter valid quantity");
    const existing = cart.find(c => c._id === s._id);
    if (existing) {
      setCart(cart.map(c => c._id === s._id ? { ...c, buyQty: c.buyQty + q, total: (c.buyQty + q) * s.price } : c));
    } else {
      setCart([...cart, { ...s, buyQty: q, total: q * s.price }]);
    }
    setQty({ ...qty, [s._id]: "" });
  };

  const removeFromCart = (id) => setCart(cart.filter(c => c._id !== id));
  const proceedToPayment = () => cart.length === 0 ? alert("Cart is empty") : setPage("payment");

  const confirmPayment = async () => {
    try {
      for (let c of cart) {
        await fetch(`${API}/buy/${c._id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: c.buyQty }),
        });
      }
      generateInvoice(cart);
      const newOrder = { id: Date.now(), items: cart };
      setOrders([...orders, newOrder]);
      setAllOrders([...allOrders, newOrder]);
      setCart([]);
      setPage("history");
      fetchSweets();
    } catch (err) {
      alert("Payment failed");
    }
  };

  const generateInvoice = (items) => {
    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text("JP SWEET SHOP", 20, 20);
    pdf.setFontSize(10);
    pdf.text(`Customer Name: ${username}`, 20, 30);
    pdf.text(`Email: ${email}`, 20, 36);
    pdf.text(`Phone: ${phone}`, 20, 42);
    pdf.text(`Date: ${new Date().toLocaleString()}`, 20, 48);

    const tableData = items.map(i => [i.name, i.buyQty, `₹${i.total.toFixed(2)}`]);
    autoTable(pdf, { startY: 55, head: [["Item", "Qty (kg)", "Amount"]], body: tableData });

    const subtotal = items.reduce((a, b) => a + b.total, 0);
    const gst = subtotal * GST_RATE;
    const total = subtotal + gst;

    pdf.text(`Subtotal: ₹${subtotal.toFixed(2)}`, 140, pdf.lastAutoTable.finalY + 10);
    pdf.text(`GST (5%): ₹${gst.toFixed(2)}`, 140, pdf.lastAutoTable.finalY + 16);
    pdf.text(`Total: ₹${total.toFixed(2)}`, 140, pdf.lastAutoTable.finalY + 22);
    pdf.save("Invoice.pdf");
  };

  // ---------- ADMIN ACTIONS ----------
const restockSweet = async (id) => {
  const q = qty[id];
  if (!q || q <= 0) return alert("Enter valid quantity");
  try {
    await fetch(`${API}/restock/${id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}` // ✅ REQUIRED
      },
      body: JSON.stringify({ quantity: q }),
    });
    setQty({ ...qty, [id]: "" });
  } catch (err) {
    alert("Restock failed");
    console.error(err);
  }
};

  const generateSalesReport = () => {
    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text("JP SWEET SHOP - SALES REPORT", 20, 20);
    pdf.setFontSize(10);

    const reportData = [];
    let grandTotal = 0;
    allOrders.forEach(o => o.items.forEach(i => {
      reportData.push([i.name, i.buyQty, `₹${i.total.toFixed(2)}`]);
      grandTotal += i.total;
    }));
    autoTable(pdf, { startY: 30, head: [["Item", "Qty", "Amount"]], body: reportData });
    pdf.text(`Grand Total: ₹${grandTotal.toFixed(2)}`, 140, pdf.lastAutoTable.finalY + 10);
    pdf.save("Sales_Report.pdf");
  };

  // ---------- STYLING ----------
  const styles = {
    page: { fontFamily: "Poppins, sans-serif", backgroundColor: "#fffaf0", minHeight: "100vh", padding: 10, paddingBottom: 50 },
    header: { backgroundColor: "#ff6f61", padding: "15px 10px", textAlign: "center", color: "#fff", boxShadow: "0 5px 10px rgba(0,0,0,0.2)" },
    headerTitle: { margin: 0, fontSize: "2rem" },
    navBtn: { margin: "5px 5px", padding: "8px 15px", borderRadius: 25, border: "none", backgroundColor: "#ff9a76", color: "#fff", cursor: "pointer", fontWeight: "bold" },
    banner: { backgroundColor: "#ffe8d6", margin: "20px auto", borderRadius: 20, width: "100%", maxWidth: 900, padding: "30px 20px", textAlign: "center", color: "#6a4c3b", boxShadow: "0 5px 20px rgba(0,0,0,0.25)" },
    grid: { display: "flex", justifyContent: "center", gap: "15px", flexWrap: "wrap", marginTop: 20 },
    card: { backgroundColor: "#fff3e0", borderRadius: 20, padding: 20, width: "calc(50% - 15px)", maxWidth: 200, textAlign: "center", boxShadow: "0 6px 15px rgba(0,0,0,0.15)", cursor: "pointer" },
    btn: { padding: "10px 20px", borderRadius: 20, border: "none", backgroundColor: "#ff7f50", color: "#fff", cursor: "pointer", fontWeight: "bold", marginTop: 10 },
    footer: { backgroundColor: "#ff6f61", marginTop: 50, padding: 20, textAlign: "center", color: "#fff", borderRadius: 10 },
    input: { padding: "8px", width: "60px", borderRadius: 8, border: "1px solid #ccc", marginTop: 5 },
    sectionTitle: { fontSize: "1.5rem", marginBottom: 15, color: "#6a4c3b" },
  };

  // ---------- LANDING PAGE ----------
if (page === "landing") {
  return (
    <div style={{ ...styles.page, backgroundColor: "#fff0f5" }}>
      <header style={{ ...styles.header, backgroundColor: "#ff4d6d" }}>
        <h1 style={{ fontSize: "2.5rem" }}>JP SWEET SHOP</h1>
        <p style={{ fontSize: 20, fontWeight: "bold" }}>
          The Best Sweets in Town
        </p>
        <nav>
          <button
            style={styles.navBtn}
            onClick={() => setPage("landing")}
          >
            Home
          </button>
          <button
            style={styles.navBtn}
            onClick={() => setPage("login")}
          >
            Login
          </button>
        </nav>
      </header>

      <section style={styles.banner}>
        <h2 style={{ fontSize: 40 }}>Delicious Sweets, Every Day!</h2>
        <p style={{ fontSize: 22 }}>
          Freshly made, handcrafted, and full of love.
        </p>
      </section>

      <section style={{ textAlign: "center", marginTop: 40 }}>
        <h2 style={{ fontSize: 30, color: "#6a4c3b" }}>
          Our Bestsellers
        </h2>

        <div style={styles.grid}>
          {["Ladoo", "Jalebi", "Kaju Katli", "Barfi"].map(item => (
            <div key={item} style={styles.card}>
              <h3>{item}</h3>
              <p>Delicious & Sweet</p>
              <button
                style={styles.btn}
                onClick={() => setPage("login")}
              >
                Order Now
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer style={styles.footer}>
        <p><strong>Branches:</strong> Chennai | Bangalore | Coimbatore</p>
        <p>&copy; 2025 JP Sweet Shop</p>
      </footer>
    </div>
  );
}

  // ---------- LOGIN PAGE ----------
  if (page === "login") {
    return (
      <div style={{ ...styles.page, textAlign: "center", paddingTop: 50 }}>
        <h2 style={styles.sectionTitle}>Login</h2>
        <div>
          <button style={role === "customer" ? { ...styles.btn, backgroundColor: "#ffb703" } : styles.btn} onClick={() => setRole("customer")}>Customer</button>
          <button style={role === "admin" ? { ...styles.btn, backgroundColor: "#ffb703" } : styles.btn} onClick={() => setRole("admin")}>Admin</button>
        </div>

        <div style={{ marginTop: 20 }}>
          {role === "customer" && (
            <>
              <input placeholder="Name" style={{ display: "block", margin: "10px auto" }} onChange={e => setUsername(e.target.value)} />
              <input placeholder="Email" style={{ display: "block", margin: "10px auto" }} onChange={e => setEmail(e.target.value)} />
              <input placeholder="Phone Number" style={{ display: "block", margin: "10px auto" }} onChange={e => setPhone(e.target.value)} />
            </>
          )}
          {role === "admin" && (
            <>
              <input type="text" placeholder="Username" onChange={e => setUsername(e.target.value)} />
              <input type="password" placeholder="Password" style={{ marginLeft: 10 }} onChange={e => setPassword(e.target.value)} />
            </>
          )}
        </div>

        <div style={{ marginTop: 20 }}>
          <button style={styles.btn} onClick={login}>Login</button>
          <button style={styles.btn} onClick={() => setPage("landing")}>Back</button>
        </div>
      </div>
    );
  }

  // ---------- SHOP PAGE ----------
  if (page === "shop") {
    return (
      <div style={styles.page}>
        <header style={styles.header}>
          <h1 style={styles.headerTitle}>JP SWEET SHOP</h1>
          <div>
            <button style={styles.btn} onClick={logout}>Logout</button>
            <button style={styles.btn} onClick={() => setPage("cart")}>Cart ({cart.length})</button>
            <button style={styles.btn} onClick={() => setPage("history")}>Order History</button>
          </div>
        </header>

        <h2 style={{ textAlign: "center", marginTop: 20, color: "#6a4c3b" }}>Available Sweets</h2>
        <div style={styles.grid}>
          {sweets.map(s => (
            <div key={s._id} style={styles.card}>
              <h3>{s.name}</h3>
              <p>Price: ₹{s.price}/kg</p>
              <input type="number" placeholder="kg" value={qty[s._id] || ""} style={styles.input} onChange={e => setQty({ ...qty, [s._id]: Number(e.target.value) })} />
              <button style={styles.btn} onClick={() => addToCart(s)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- CART PAGE ----------
  if (page === "cart") {
    const subtotal = cart.reduce((a, b) => a + b.total, 0);
    const gst = subtotal * GST_RATE;
    const total = subtotal + gst;

    return (
      <div style={styles.page}>
        <header style={styles.header}>
          <h1 style={styles.headerTitle}>Your Cart</h1>
          <div>
            <button style={styles.btn} onClick={() => setPage("shop")}>Back to Shop</button>
            <button style={styles.btn} onClick={logout}>Logout</button>
          </div>
        </header>
        <div style={{ textAlign: "center", marginTop: 20 }}>
          {cart.length === 0 ? <p>Your cart is empty.</p> :
            cart.map(c => (
              <div key={c._id} style={{ margin: 10, padding: 10, border: "1px solid #ccc", borderRadius: 10 }}>
                <h3>{c.name}</h3>
                <p>Qty: {c.buyQty} kg | Total: ₹{c.total.toFixed(2)}</p>
                <button style={styles.btn} onClick={() => removeFromCart(c._id)}>Remove</button>
              </div>
            ))}
          {cart.length > 0 &&
            <>
              <p style={{ marginTop: 10 }}>Subtotal: ₹{subtotal.toFixed(2)}</p>
              <p>GST 5%: ₹{gst.toFixed(2)}</p>
              <h3>Total: ₹{total.toFixed(2)}</h3>
              <button style={styles.btn} onClick={proceedToPayment}>Proceed to Payment</button>
            </>
          }
        </div>
      </div>
    );
  }// ---------- PAYMENT PAGE ----------
if (page === "payment") {
  const subtotal = cart.reduce((a, b) => a + b.total, 0);
  const gst = subtotal * GST_RATE;
  const total = subtotal + gst;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.headerTitle}>Payment</h1>
      </header>

      <div style={{ textAlign: "center", marginTop: 20 }}>
        <h3>Order Summary</h3>

        {cart.map(c => (
          <p key={c._id}>
            {c.name}: {c.buyQty} kg - ₹{c.total.toFixed(2)}
          </p>
        ))}

        <p>Subtotal: ₹{subtotal.toFixed(2)}</p>
        <p>GST 5%: ₹{gst.toFixed(2)}</p>
        <h3>Total: ₹{total.toFixed(2)}</h3>

        {/* ✅ QR CODE (CENTERED) */}
        <h3 style={{ marginTop: 20 }}>Pay via QR Code</h3>

        <div style={{ display: "flex", justifyContent: "center" }}>
          <QRCodeCanvas
            value={`upi://pay?pa=shop@upi&pn=JP Sweet Shop&am=${total.toFixed(2)}`}
            size={160}
          />
        </div>

        {/* ✅ BUTTON (CENTERED) */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>
          <button style={styles.btn} onClick={confirmPayment}>
            Confirm Payment & Get Invoice
          </button>
        </div>
      </div>
    </div>
  );
}



  // ---------- ORDER HISTORY PAGE ----------
  if (page === "history") {
    return (
      <div style={styles.page}>
        <header style={styles.header}>
          <h1 style={styles.headerTitle}>Your Orders</h1>
          <div>
            <button style={styles.btn} onClick={() => setPage("shop")}>Back to Shop</button>
            <button style={styles.btn} onClick={logout}>Logout</button>
          </div>
        </header>
        <div style={{ marginTop: 20, textAlign: "center" }}>
          {orders.length === 0 ? <p>No past orders yet.</p> :
            orders.map(o => (
              <div key={o.id} style={{ margin: 10, padding: 10, border: "1px solid #ccc", borderRadius: 10 }}>
                <p><strong>Order ID:</strong> {o.id}</p>
                {o.items.map(i => <p key={i._id}>{i.name} - {i.buyQty} kg - ₹{i.total.toFixed(2)}</p>)}
                <button style={styles.btn} onClick={() => generateInvoice(o.items)}>Download Invoice</button>
              </div>
            ))}
        </div>
      </div>
    );
  }

  // ---------- ADMIN PAGE ----------
  if (page === "admin") {
    return (
      <div style={styles.page}>
        <header style={styles.header}>
          <h1 style={styles.headerTitle}>Admin Panel</h1>
          <button style={styles.btn} onClick={logout}>Logout</button>
        </header>
        <h2 style={{ textAlign: "center", marginTop: 20, color: "#6a4c3b" }}>Restock Sweets</h2>
        <div style={styles.grid}>
          {sweets.map(s => (
            <div key={s._id} style={styles.card}>
              <h3>{s.name}</h3>
              <p>Available: {s.quantity} kg</p>
              <input type="number" placeholder="Qty" value={qty[s._id] || ""} style={styles.input} onChange={e => setQty({ ...qty, [s._id]: Number(e.target.value) })} />
              <button style={styles.btn} onClick={() => restockSweet(s._id)}>Restock</button>
            </div>
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <button style={styles.btn} onClick={generateSalesReport}>Generate Sales Report</button>
        </div>
      </div>
    );
  }

  return <div>Loading...</div>;
}

export default App;
