// Initialize default menu items
const defaultMenuItems = [
    {
        id: 1,
        name: 'Idly',
        price: 30,
        image: 'https://images.unsplash.com/photo-1625878643850-d97070f24a82?auto=format&fit=crop&w=600&q=80',
        description: 'Soft and fluffy steamed rice cakes served with chutney'
    },
    {
        id: 2,
        name: 'Puttu',
        price: 40,
        image: 'https://images.unsplash.com/photo-1608039629097-3634c5c06c31?auto=format&fit=crop&w=600&q=80',
        description: 'Steamed rice flour layered with grated coconut'
    },
    {
        id: 3,
        name: 'Poori',
        price: 35,
        image: 'https://images.unsplash.com/photo-1630201222458-5d1128f67a8c?auto=format&fit=crop&w=600&q=80',
        description: 'Deep-fried puffed bread with potato masala'
    },
    {
        id: 4,
        name: 'Coffee',
        price: 25,
        image: 'https://images.unsplash.com/photo-1459257868276-5e65389e2722?auto=format&fit=crop&w=600&q=80',
        description: 'Authentic South Indian filter coffee'
    },
    {
        id: 5,
        name: 'Dosa',
        price: 50,
        image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80',
        description: 'Crispy fermented rice and lentil crepe'
    },
    {
        id: 6,
        name: 'Vada',
        price: 20,
        image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=600&q=80',
        description: 'Golden fried lentil doughnuts'
    },
    {
        id: 7,
        name: 'Pazhampori',
        price: 30,
        image: 'https://images.unsplash.com/photo-1608039829317-964c228c0486?auto=format&fit=crop&w=600&q=80',
        description: 'Sweet banana fritters with jaggery'
    }
];

const QR_LOCK_PASSWORD = '123';
const PAYEE_VPA = '9080714149@naviaxis';
const PAYEE_NAME = 'Naviaxis Restaurant';
const QR_SCANNER_IMAGE_URL = 'https://images.unsplash.com/photo-1614283238337-0c6e6c39e8de?auto=format&fit=crop&w=600&q=80';
// Boss-configured QR image for payments (stored in localStorage), falls back to default URL
let bossQrImage = localStorage.getItem('bossQrImage') || QR_SCANNER_IMAGE_URL;
let qrUnlocked = false;
let currentTotal = 0;

// Initialize data from localStorage or use defaults
let menuItems = JSON.parse(localStorage.getItem('menuItems')) || defaultMenuItems;
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let orders = JSON.parse(localStorage.getItem('orders')) || [];
let nextItemId = Math.max(...menuItems.map(item => item.id), 0) + 1;

// Save to localStorage
function saveMenuItems() {
    localStorage.setItem('menuItems', JSON.stringify(menuItems));
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

async function saveOrders() {
    // Persist locally for offline use
    localStorage.setItem('orders', JSON.stringify(orders));

    // Also send the latest order to the backend (if any)
    const lastOrder = orders[orders.length - 1];
    if (!lastOrder) return;

    try {
        await fetch('/api/invoices', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                items: lastOrder.items,
                total: lastOrder.total,
                date: lastOrder.date
            })
        });
    } catch (err) {
        console.error('Failed to sync order with backend', err);
    }
}

function buildPaymentUrl(amount) {
    const params = new URLSearchParams({
        pa: PAYEE_VPA,
        pn: PAYEE_NAME,
        am: amount.toFixed(2),
        cu: 'INR',
        tn: 'Restaurant Order'
    });
    return `upi://pay?${params.toString()}`;
}

// Navigation
function showSection(section) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(`${section}-section`).classList.add('active');
    event.target.classList.add('active');
    
    if (section === 'menu') {
        renderMenu();
    } else if (section === 'cart') {
        renderCart();
        renderBill();
    } else if (section === 'manage') {
        renderManageMenu();
    } else if (section === 'reports') {
        generateReport();
    }
}

// Render Menu
function renderMenu() {
    const menuGrid = document.getElementById('menu-grid');
    menuGrid.innerHTML = '';
    
    menuItems.forEach(item => {
        const menuItem = document.createElement('div');
        menuItem.className = 'menu-item';
        menuItem.onclick = () => addToCart(item.id);
        
        menuItem.innerHTML = `
            <img src="${item.image || 'https://via.placeholder.com/300x200?text=' + item.name}" 
                 alt="${item.name}" 
                 class="menu-item-image"
                 onerror="this.src='https://via.placeholder.com/300x200?text=${item.name}'">
            <div class="menu-item-info">
                <div class="menu-item-name">${item.name}</div>
                <div class="menu-item-description">${item.description || ''}</div>
                <div class="menu-item-price">
                    <span>₹${item.price.toFixed(2)}</span>
                    <button class="add-btn" onclick="event.stopPropagation(); addToCart(${item.id})">Add +</button>
                </div>
            </div>
        `;
        
        menuGrid.appendChild(menuItem);
    });
}

// Add to Cart
function addToCart(itemId) {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;
    
    const cartItem = cart.find(c => c.id === itemId);
    if (cartItem) {
        cartItem.quantity += 1;
    } else {
        cart.push({ ...item, quantity: 1 });
    }
    
    saveCart();
    renderCart();
    renderBill();
    
    // Show notification
    showNotification(`${item.name} added to cart!`);
}

// Remove from Cart
function removeFromCart(itemId) {
    cart = cart.filter(c => c.id !== itemId);
    saveCart();
    renderCart();
    renderBill();
}

// Update Quantity
function updateQuantity(itemId, change) {
    const cartItem = cart.find(c => c.id === itemId);
    if (!cartItem) return;
    
    cartItem.quantity += change;
    if (cartItem.quantity <= 0) {
        removeFromCart(itemId);
        return;
    }
    
    saveCart();
    renderCart();
    renderBill();
}

// Render Cart
function renderCart() {
    const cartList = document.getElementById('cart-list');
    const cartTotal = document.getElementById('cart-total');
    
    if (cart.length === 0) {
        cartList.innerHTML = '<p class="empty-cart">Your cart is empty</p>';
        cartTotal.textContent = '0.00';
        return;
    }
    
    cartList.innerHTML = '';
    let total = 0;
    
    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        const cartItem = document.createElement('div');
        cartItem.className = 'cart-item';
        cartItem.innerHTML = `
            <div class="cart-item-info">
                <div class="cart-item-name">${item.name}</div>
                <div class="cart-item-price">₹${item.price.toFixed(2)} × ${item.quantity}</div>
            </div>
            <div class="cart-item-controls">
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                <span class="quantity">${item.quantity}</span>
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                <button class="remove-btn" onclick="removeFromCart(${item.id})">Remove</button>
            </div>
        `;
        
        cartList.appendChild(cartItem);
    });
    
    cartTotal.textContent = total.toFixed(2);
}

// Render Bill
function renderBill() {
    const billItems = document.getElementById('bill-items');
    const billTotal = document.getElementById('bill-total');
    
    if (cart.length === 0) {
        billItems.innerHTML = '<div class="bill-item"><span>No items</span></div>';
        billTotal.textContent = '0.00';
        return;
    }
    
    billItems.innerHTML = '';
    let total = 0;
    
    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        const billItem = document.createElement('div');
        billItem.className = 'bill-item';
        billItem.innerHTML = `
            <span>${item.name}</span>
            <span>${item.quantity}</span>
            <span>₹${itemTotal.toFixed(2)}</span>
        `;
        
        billItems.appendChild(billItem);
    });
    
    billTotal.textContent = total.toFixed(2);
    currentTotal = total;
    updateSummaryDisplay();
}

// Generate QR Code
function generateQRCode() {
    if (cart.length === 0) {
        alert('Cart is empty!');
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const paymentUrl = buildPaymentUrl(total);
    const qrContainer = document.getElementById('qr-code-container');
    const paymentLinkEl = document.getElementById('payment-link');
    const qrImageEl = document.getElementById('qr-code-image');
    const qrDownloadBtn = document.getElementById('qr-download-btn');

    if (!bossQrImage) {
        alert('Boss must set the QR image in QR Settings first.');
        return;
    }

    qrContainer.style.display = 'block';
    if (paymentLinkEl) {
        paymentLinkEl.innerHTML = `
            <span>UPI Link:</span>
            <a href="${paymentUrl}" target="_blank" rel="noopener">
                ${paymentUrl}
            </a>
        `;
    }
    if (qrImageEl) {
        qrImageEl.src = bossQrImage;
        qrImageEl.style.display = 'block';
    }
    if (qrDownloadBtn) {
        qrDownloadBtn.href = bossQrImage;
        qrDownloadBtn.classList.remove('disabled');
        qrDownloadBtn.removeAttribute('aria-disabled');
    }
}

// Print Bill
function printBill() {
    if (cart.length === 0) {
        alert('Cart is empty!');
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const billContent = `
        <div style="padding: 20px; font-family: Arial, sans-serif;">
            <h2 style="text-align: center; color: #667eea;">RESTAURANT BILL</h2>
            <hr>
            <p><strong>Date:</strong> ${new Date().toLocaleString()}</p>
            <table style="width: 100%; margin: 20px 0; border-collapse: collapse;">
                <thead>
                    <tr style="background: #667eea; color: white;">
                        <th style="padding: 10px; text-align: left;">Item</th>
                        <th style="padding: 10px; text-align: center;">Qty</th>
                        <th style="padding: 10px; text-align: right;">Price</th>
                    </tr>
                </thead>
                <tbody>
                    ${cart.map(item => `
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.name}</td>
                            <td style="padding: 8px; text-align: center; border-bottom: 1px solid #ddd;">${item.quantity}</td>
                            <td style="padding: 8px; text-align: right; border-bottom: 1px solid #ddd;">₹${(item.price * item.quantity).toFixed(2)}</td>
                        </tr>
                    `).join('')}
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="2" style="padding: 10px; text-align: right; font-weight: bold;">Total:</td>
                        <td style="padding: 10px; text-align: right; font-weight: bold; font-size: 1.2em;">₹${total.toFixed(2)}</td>
                    </tr>
                </tfoot>
            </table>
            <p style="text-align: center; margin-top: 30px;">Thank you for your visit!</p>
        </div>
    `;
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Bill</title>
            </head>
            <body>
                ${billContent}
            </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.print();
}

// Clear Cart
function clearCart() {
    if (cart.length === 0) {
        alert('Cart is already empty!');
        return;
    }
    
    if (confirm('Are you sure you want to clear the cart?')) {
        cart = [];
        saveCart();
        renderCart();
        renderBill();
        document.getElementById('qr-code-container').style.display = 'none';
        resetPaymentLink();
        resetPaymentSummaryInput();
        showNotification('Cart cleared!');
    }
}

// Save Order
function saveOrder() {
    if (cart.length === 0) return;
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const order = {
        id: Date.now(),
        items: cart.map(item => ({ ...item })),
        total: total,
        date: new Date().toISOString()
    };
    
    orders.push(order);
    saveOrders();
}


// Manage Menu - Save Item
function saveMenuItem(event) {
    event.preventDefault();
    
    const id = document.getElementById('item-id').value;
    const name = document.getElementById('item-name').value;
    const price = parseFloat(document.getElementById('item-price').value);
    const image = document.getElementById('item-image').value;
    const description = document.getElementById('item-description').value;
    
    if (id) {
        // Edit existing item
        const index = menuItems.findIndex(item => item.id === parseInt(id));
        if (index !== -1) {
            menuItems[index] = { ...menuItems[index], name, price, image, description };
        }
    } else {
        // Add new item
        menuItems.push({
            id: nextItemId++,
            name,
            price,
            image,
            description
        });
    }
    
    saveMenuItems();
    resetForm();
    renderManageMenu();
    renderMenu();
    showNotification('Menu item saved!');
}

// Reset Form
function resetForm() {
    document.getElementById('menu-form').reset();
    document.getElementById('item-id').value = '';
}

// Edit Menu Item
function editMenuItem(itemId) {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;
    
    document.getElementById('item-id').value = item.id;
    document.getElementById('item-name').value = item.name;
    document.getElementById('item-price').value = item.price;
    document.getElementById('item-image').value = item.image || '';
    document.getElementById('item-description').value = item.description || '';
    
    document.getElementById('menu-form').scrollIntoView({ behavior: 'smooth' });
}

// Delete Menu Item
function deleteMenuItem(itemId) {
    if (confirm('Are you sure you want to delete this menu item?')) {
        menuItems = menuItems.filter(item => item.id !== itemId);
        saveMenuItems();
        renderManageMenu();
        renderMenu();
        showNotification('Menu item deleted!');
    }
}

// Render Manage Menu
function renderManageMenu() {
    const manageList = document.getElementById('manage-menu-list');
    manageList.innerHTML = '';
    
    if (menuItems.length === 0) {
        manageList.innerHTML = '<p>No menu items. Add some items to get started!</p>';
        return;
    }
    
    menuItems.forEach(item => {
        const menuItem = document.createElement('div');
        menuItem.className = 'manage-menu-item';
        menuItem.innerHTML = `
            <div class="manage-menu-item-info">
                <div class="manage-menu-item-name">${item.name}</div>
                <div class="manage-menu-item-price">₹${item.price.toFixed(2)}</div>
            </div>
            <div class="manage-menu-item-actions">
                <button class="btn-edit" onclick="editMenuItem(${item.id})">Edit</button>
                <button class="btn-delete" onclick="deleteMenuItem(${item.id})">Delete</button>
            </div>
        `;
        
        manageList.appendChild(menuItem);
    });
}

// Generate Sales Report
function generateReport() {
    const monthInput = document.getElementById('report-month');
    const selectedMonth = monthInput.value || new Date().toISOString().slice(0, 7);
    
    const monthOrders = orders.filter(order => {
        const orderDate = new Date(order.date);
        const orderMonth = orderDate.toISOString().slice(0, 7);
        return orderMonth === selectedMonth;
    });
    
    const totalSales = monthOrders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = monthOrders.length;
    const avgOrder = totalOrders > 0 ? totalSales / totalOrders : 0;
    
    document.getElementById('total-sales').textContent = totalSales.toFixed(2);
    document.getElementById('total-orders').textContent = totalOrders;
    document.getElementById('avg-order').textContent = avgOrder.toFixed(2);
    
    const reportOrders = document.getElementById('report-orders');
    if (monthOrders.length === 0) {
        reportOrders.innerHTML = '<p>No orders found for selected month</p>';
        return;
    }
    
    reportOrders.innerHTML = '';
    monthOrders.forEach(order => {
        const orderDiv = document.createElement('div');
        orderDiv.className = 'report-order';
        const orderDate = new Date(order.date);
        orderDiv.innerHTML = `
            <div class="report-order-header">
                <span>Order #${order.id}</span>
                <span>₹${order.total.toFixed(2)}</span>
            </div>
            <div class="report-order-date">${orderDate.toLocaleString()}</div>
            <div class="report-order-items">
                ${order.items.map(item => `${item.name} (${item.quantity}x)`).join(', ')}
            </div>
        `;
        reportOrders.appendChild(orderDiv);
    });
}

// Show Notification
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #28a745;
        color: white;
        padding: 15px 25px;
        border-radius: 10px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        z-index: 10000;
        animation: slideIn 0.3s;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s';
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}

// Add CSS for notification animation
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Update Pay Now button to save order
function handlePayNow() {
    if (cart.length === 0) {
        alert('Cart is empty!');
        return;
    }

    generateQRCode();
    setTimeout(() => {
        if (confirm('Complete payment and save order?')) {
            saveOrder();
            showNotification('Payment successful! Order saved.');
            cart = [];
            saveCart();
            renderCart();
            renderBill();
            document.getElementById('qr-code-container').style.display = 'none';
            resetPaymentLink();
            resetPaymentSummaryInput();
        }
    }, 500);
}

function openQrLocker() {
    const modal = document.getElementById('qr-locker-modal');
    const passwordInput = document.getElementById('qr-password');
    const errorEl = document.getElementById('qr-password-error');
    if (!modal || !passwordInput || !errorEl) return;

    errorEl.textContent = '';
    passwordInput.value = '';
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    setTimeout(() => passwordInput.focus(), 50);
}

function closeQrLocker() {
    const modal = document.getElementById('qr-locker-modal');
    if (!modal) return;
    modal.classList.remove('open');
    document.body.classList.remove('modal-open');
}

function verifyQrPassword(event) {
    event.preventDefault();
    const passwordInput = document.getElementById('qr-password');
    const errorEl = document.getElementById('qr-password-error');
    if (!passwordInput || !errorEl) return;

    if (passwordInput.value.trim() === QR_LOCK_PASSWORD) {
        qrUnlocked = true;
        errorEl.textContent = '';
        closeQrLocker();
        showQrLockerContent();
        showNotification('QR scanner unlocked for payments!');
    } else {
        errorEl.textContent = 'Incorrect password. Please try again.';
        passwordInput.focus();
        passwordInput.select();
    }
}

function showQrLockerContent() {
    const lockerContent = document.getElementById('qr-locker-content');
    const qrImage = document.getElementById('qr-scanner-image');
    const downloadLink = document.getElementById('qr-download-link');

    if (lockerContent) {
        lockerContent.classList.add('visible');
    }
    if (qrImage && qrImage.src !== bossQrImage) {
        qrImage.src = bossQrImage;
    }
    if (downloadLink) {
        downloadLink.href = bossQrImage;
        downloadLink.classList.remove('disabled');
        downloadLink.removeAttribute('aria-disabled');
    }
}

function handleQrImageUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        const dataUrl = e.target.result;
        if (typeof dataUrl === 'string') {
            bossQrImage = dataUrl;
            localStorage.setItem('bossQrImage', dataUrl);

            const qrImage = document.getElementById('qr-scanner-image');
            const downloadLink = document.getElementById('qr-download-link');

            if (qrImage) {
                qrImage.src = bossQrImage;
            }
            if (downloadLink) {
                downloadLink.href = bossQrImage;
                downloadLink.classList.remove('disabled');
                downloadLink.removeAttribute('aria-disabled');
            }

            showNotification('QR image updated for payments.');
        }
    };
    reader.readAsDataURL(file);
}

function resetPaymentLink() {
    const paymentLinkEl = document.getElementById('payment-link');
    const qrImageEl = document.getElementById('qr-code-image');
    const qrDownloadBtn = document.getElementById('qr-download-btn');
    if (paymentLinkEl) {
        paymentLinkEl.innerHTML = '';
    }
    if (qrImageEl) {
        qrImageEl.src = '';
        qrImageEl.style.display = 'none';
    }
    if (qrDownloadBtn) {
        qrDownloadBtn.href = '#';
        qrDownloadBtn.classList.add('disabled');
        qrDownloadBtn.setAttribute('aria-disabled', 'true');
    }
}

function updateSummaryDisplay() {
    const totalEl = document.getElementById('summary-total');
    const balanceEl = document.getElementById('summary-balance');
    const noteEl = document.getElementById('balance-note');
    const amountInput = document.getElementById('amount-paid');
    if (totalEl) {
        totalEl.textContent = currentTotal.toFixed(2);
    }
    if (!amountInput) return;
    const paid = parseFloat(amountInput.value);
    const validPaid = isNaN(paid) ? null : paid;
    if (validPaid === null) {
        if (balanceEl) balanceEl.textContent = '0.00';
        if (noteEl) noteEl.textContent = 'Enter paid amount to see balance.';
        return;
    }
    const balance = validPaid - currentTotal;
    if (balanceEl) {
        balanceEl.textContent = balance.toFixed(2);
    }
    if (noteEl) {
        if (balance > 0) {
            noteEl.textContent = `Return ₹${balance.toFixed(2)} as change.`;
        } else if (balance < 0) {
            noteEl.textContent = `Customer still owes ₹${Math.abs(balance).toFixed(2)}.`;
        } else {
            noteEl.textContent = 'Exact amount received.';
        }
    }
}

function updateBalanceSummary() {
    updateSummaryDisplay();
}

function resetPaymentSummaryInput() {
    const amountInput = document.getElementById('amount-paid');
    if (amountInput) {
        amountInput.value = '';
    }
    const balanceEl = document.getElementById('summary-balance');
    const noteEl = document.getElementById('balance-note');
    if (balanceEl) balanceEl.textContent = '0.00';
    if (noteEl) noteEl.textContent = 'Enter paid amount to see balance.';
}

// Make functions available globally
window.handlePayNow = handlePayNow;
window.showSection = showSection;
window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.updateQuantity = updateQuantity;
window.generateQRCode = generateQRCode;
window.printBill = printBill;
window.clearCart = clearCart;
window.saveMenuItem = saveMenuItem;
window.resetForm = resetForm;
window.editMenuItem = editMenuItem;
window.deleteMenuItem = deleteMenuItem;
window.generateReport = generateReport;
window.openQrLocker = openQrLocker;
window.closeQrLocker = closeQrLocker;
window.verifyQrPassword = verifyQrPassword;
window.showQrLockerContent = showQrLockerContent;
window.resetPaymentLink = resetPaymentLink;
window.updateBalanceSummary = updateBalanceSummary;
window.handleQrImageUpload = handleQrImageUpload;

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Initialize
    renderMenu();
    renderCart();
    renderBill();
    renderManageMenu();

    // Try to load orders from backend to keep reports in sync across devices
    fetch('/api/invoices')
        .then(res => res.ok ? res.json() : [])
        .then(data => {
            if (Array.isArray(data) && data.length) {
                orders = data.map(inv => ({
                    id: inv.id,
                    items: inv.items || [],
                    total: inv.total || 0,
                    date: inv.date || new Date().toISOString()
                }));
                saveOrders();
            }
        })
        .catch(err => {
            console.error('Failed to load invoices from backend', err);
        });
    
    // Set default month for report
    const monthInput = document.getElementById('report-month');
    if (monthInput) {
        monthInput.value = new Date().toISOString().slice(0, 7);
        generateReport();
    }
});

