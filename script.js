/**
 * CORE JAVASCRIPT LOGIC
 * Includes StorageManager, Utils, Auth, Inventory, and Admin logic.
 */

// --- CONFIGURATION ---
const KEYS = {
  USERS: 'users',
  INVENTORY: 'inventory',
  SESSION: 'currentUser',
  THEME: 'theme_preference'
};

// --- UTILITIES ---
class Utils {
  static generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  static showToast(message, type = 'info') {
    const container = document.getElementById('toast-container') || Utils.createToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  static createToastContainer() {
    const div = document.createElement('div');
    div.id = 'toast-container';
    document.body.appendChild(div);
    return div;
  }
}

// --- STORAGE MANAGER ---
class StorageManager {
  static getUsers() {
    const users = JSON.parse(localStorage.getItem(KEYS.USERS) || '[]');
    // Ensure Admin Exists
    if (!users.find(u => u.username === 'admin')) {
      users.push({
        id: 'admin_001',
        username: 'admin',
        names: 'System Admin',
        phone: '0000000000',
        password: 'admin123',
        role: 'admin'
      });
      localStorage.setItem(KEYS.USERS, JSON.stringify(users));
    }
    return users;
  }

  static saveUser(user) {
    const users = this.getUsers();
    users.push(user);
    localStorage.setItem(KEYS.USERS, JSON.stringify(users));
  }

  static deleteUser(username) {
    let users = this.getUsers();
    users = users.filter(u => u.username !== username);
    localStorage.setItem(KEYS.USERS, JSON.stringify(users));

    // Cascade delete inventory
    let allInventory = this.getAllInventory();
    delete allInventory[username];
    localStorage.setItem(KEYS.INVENTORY, JSON.stringify(allInventory));
  }

  static getCurrentUser() {
    return JSON.parse(localStorage.getItem(KEYS.SESSION));
  }

  static setCurrentUser(user) {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(user));
  }

  static logout() {
    localStorage.removeItem(KEYS.SESSION);
    window.location.href = 'login.html';
  }

  // Inventory: { username: [ {id, name, qty, price, status} ] }
  static getAllInventory() {
    return JSON.parse(localStorage.getItem(KEYS.INVENTORY) || '{}');
  }

  static getUserInventory(username) {
    const all = this.getAllInventory();
    return all[username] || [];
  }

  static saveItem(username, item) {
    const all = this.getAllInventory();
    if (!all[username]) all[username] = [];

    // If item has ID, it's an update
    if (item.id) {
      const idx = all[username].findIndex(i => i.id === item.id);
      if (idx !== -1) all[username][idx] = item;
      else all[username].push(item);
    } else {
      item.id = Utils.generateId();
      all[username].push(item);
    }

    localStorage.setItem(KEYS.INVENTORY, JSON.stringify(all));
    return item;
  }

  static deleteItem(username, itemId) {
    const all = this.getAllInventory();
    if (all[username]) {
      all[username] = all[username].filter(i => i.id !== itemId);
      localStorage.setItem(KEYS.INVENTORY, JSON.stringify(all));
    }
  }
}

// --- THEME MANAGER ---
class ThemeManager {
  static init() {
    const saved = localStorage.getItem(KEYS.THEME);
    if (saved === 'dark') {
      document.body.classList.add('dark');
    }

    // Keyboard Shortcut: Alt + T
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 't') {
        this.toggle();
      }
    });
  }

  static toggle() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem(KEYS.THEME, isDark ? 'dark' : 'light');
  }
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();

  // Router Check
  const path = window.location.pathname;
  if (path.includes('login.html') || path.includes('register.html')) {
    Auth.init();
  } else if (path.includes('inventory.html')) {
    InventoryManager.init();
  } else if (path.includes('admin.html')) {
    AdminManager.init();
  }
});

// --- AUTH HANDLER ---
class Auth {
  static init() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => this.handleRegister(e));
    }
  }

  static handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('regUsername').value.trim();
    const names = document.getElementById('regNames').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value.trim();

    // Validation
    if (!username || !names || !phone || !password) {
      Utils.showToast('All fields are required', 'error');
      return;
    }

    if (!/^\d+$/.test(phone)) {
      Utils.showToast('Phone must contain only numbers', 'error');
      return;
    }

    const users = StorageManager.getUsers();
    if (users.find(u => u.username === username)) {
      Utils.showToast('Username already taken', 'error');
      return;
    }

    const newUser = {
      id: Utils.generateId(),
      username,
      names,
      phone,
      password,
      role: 'user'
    };

    StorageManager.saveUser(newUser);
    Utils.showToast('Registration successful! Redirecting...', 'success');

    setTimeout(() => {
      window.location.href = 'login.html';
    }, 1500);
  }

  static handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();

    const users = StorageManager.getUsers();
    const user = users.find(u => u.username === username && u.password === password);

    if (!user) {
      Utils.showToast('Invalid credentials', 'error');
      return;
    }

    StorageManager.setCurrentUser(user);
    Utils.showToast('Login successful', 'success');

    setTimeout(() => {
      if (user.role === 'admin') {
        window.location.href = 'admin.html';
      } else {
        window.location.href = 'inventory.html';
      }
    }, 1000);
  }
}

// --- INVENTORY MANAGER ---
class InventoryManager {
  static init() {
    this.user = StorageManager.getCurrentUser();
    if (!this.user) {
      window.location.href = 'login.html';
      return;
    }

    // Display User Name
    const userDisplay = document.getElementById('userDisplay');
    if (userDisplay) userDisplay.textContent = this.user.names;

    // Elements
    this.form = document.getElementById('addItemForm');
    this.listContainer = document.getElementById('inventoryList');
    this.searchInput = document.getElementById('searchInput');
    this.filterStatus = document.getElementById('filterStatus');
    this.statTotal = document.getElementById('statTotal');
    this.statValue = document.getElementById('statValue');
    this.cancelEditBtn = document.getElementById('cancelEdit');

    // Event Listeners
    if (this.form) this.form.addEventListener('submit', (e) => this.handleSubmit(e));
    if (this.searchInput) this.searchInput.addEventListener('input', () => this.render());
    if (this.filterStatus) this.filterStatus.addEventListener('change', () => this.render());
    if (this.cancelEditBtn) this.cancelEditBtn.addEventListener('click', () => this.resetForm());

    // Initial Render
    this.render();
  }

  static handleSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('itemId').value;
    const name = document.getElementById('itemName').value.trim();
    const qty = Number(document.getElementById('itemQty').value);
    const price = Number(document.getElementById('itemPrice').value);
    const status = document.getElementById('itemStatus').value;

    // Validation
    if (!/^[A-Za-z\s]+$/.test(name)) {
      Utils.showToast('Name must contain letters only', 'error');
      return;
    }
    if (qty <= 0) {
      Utils.showToast('Quantity must be positive', 'error');
      return;
    }
    if (price <= 0) {
      Utils.showToast('Price must be positive', 'error');
      return;
    }

    const item = {
      id: id || null, // null triggers new ID generation in saveItem
      name,
      qty,
      price,
      status
    };

    StorageManager.saveItem(this.user.username, item);
    Utils.showToast(id ? 'Item updated' : 'Item added', 'success');

    this.resetForm();
    this.render();
  }

  static resetForm() {
    this.form.reset();
    document.getElementById('itemId').value = '';
    this.cancelEditBtn.classList.add('hidden');
    this.form.querySelector('button[type="submit"]').innerHTML = '<ion-icon name="add-circle-outline"></ion-icon> Save Item';
  }

  static editItem(id) {
    const items = StorageManager.getUserInventory(this.user.username);
    const item = items.find(i => i.id === id);
    if (item) {
      document.getElementById('itemId').value = item.id;
      document.getElementById('itemName').value = item.name;
      document.getElementById('itemQty').value = item.qty;
      document.getElementById('itemPrice').value = item.price;
      document.getElementById('itemStatus').value = item.status;

      this.cancelEditBtn.classList.remove('hidden');
      this.form.querySelector('button[type="submit"]').textContent = 'Update Item';
    }
  }

  static deleteItem(id) {
    if (confirm('Are you sure you want to delete this item?')) {
      StorageManager.deleteItem(this.user.username, id);
      Utils.showToast('Item deleted', 'success');
      this.render();
    }
  }

  static render() {
    if (!this.listContainer) return;

    const items = StorageManager.getUserInventory(this.user.username);
    const search = this.searchInput.value.toLowerCase();
    const filter = this.filterStatus.value;

    const filtered = items.filter(i => {
      const matchesSearch = i.name.toLowerCase().includes(search);
      const matchesFilter = filter === 'All' || i.status === filter;
      return matchesSearch && matchesFilter;
    });

    // Update Stats
    if (this.statTotal) this.statTotal.textContent = filtered.length;
    if (this.statValue) {
      const totalVal = filtered.reduce((acc, curr) => acc + (curr.price * curr.qty), 0);
      this.statValue.textContent = '$' + totalVal.toLocaleString();
    }

    // Render List
    this.listContainer.innerHTML = '';
    if (filtered.length === 0) {
      this.listContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 40px;">
                    No items found.
                </div>`;
      return;
    }

    filtered.forEach(item => {
      const el = document.createElement('div');
      el.className = 'item-card';
      el.innerHTML = `
                <div class="item-info">
                    <h3>${item.name}</h3>
                    <div class="item-meta">
                        <span>Qty: ${item.qty}</span>
                        <span>Price: $${item.price.toFixed(2)}</span>
                        <span>Total: $${(item.qty * item.price).toFixed(2)}</span>
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:15px;">
                    <span class="badge ${item.status.toLowerCase().replace(/\s/g, '-')}">${item.status}</span>
                    <div class="item-actions">
                        <button class="btn btn-secondary sm" onclick="InventoryManager.editItem('${item.id}')">
                            <ion-icon name="create-outline"></ion-icon>
                        </button>
                        <button class="btn btn-danger sm" onclick="InventoryManager.deleteItem('${item.id}')">
                            <ion-icon name="trash-outline"></ion-icon>
                        </button>
                    </div>
                </div>
            `;
      this.listContainer.appendChild(el);
    });
  }
}

// --- ADMIN MANAGER ---
class AdminManager {
  static init() {
    this.user = StorageManager.getCurrentUser();
    if (!this.user || this.user.role !== 'admin') {
      window.location.href = 'login.html';
      return;
    }

    this.usersList = document.getElementById('usersList');
    this.adminInventoryList = document.getElementById('adminInventoryList');
    this.addUserForm = document.getElementById('adminAddUserForm');

    // Inputs
    this.adminSearchInput = document.getElementById('adminSearchInput');
    this.adminFilterStatus = document.getElementById('adminFilterStatus');

    // Listeners
    if (this.addUserForm) this.addUserForm.addEventListener('submit', (e) => this.handleAddUser(e));
    if (this.adminSearchInput) this.adminSearchInput.addEventListener('input', () => this.renderInventory());
    if (this.adminFilterStatus) this.adminFilterStatus.addEventListener('change', () => this.renderInventory());

    // Initial Render
    this.renderUsers();
    this.renderInventory();
  }

  static switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));

    // Use event from user interaction
    const target = event ? event.target : null;
    if (target && target.classList.contains('tab-btn')) {
      target.classList.add('active');
    }

    document.getElementById(`tab-${tabName}`).classList.add('active');

    if (tabName === 'users') this.renderUsers();
    if (tabName === 'inventory') this.renderInventory();
  }

  static handleAddUser(e) {
    e.preventDefault();
    const username = document.getElementById('adminUserUsername').value.trim();
    const names = document.getElementById('adminUserNames').value.trim();
    const phone = document.getElementById('adminUserPhone').value.trim();
    const password = document.getElementById('adminUserPassword').value.trim();

    if (!username || !names || !phone || !password) return;

    const users = StorageManager.getUsers();
    if (users.find(u => u.username === username)) {
      Utils.showToast('Username exists', 'error');
      return;
    }

    const newUser = {
      id: Utils.generateId(),
      username,
      names,
      phone,
      password,
      role: 'user'
    };

    StorageManager.saveUser(newUser);
    Utils.showToast('User created successfully', 'success');
    this.addUserForm.reset();
    this.renderUsers();
  }

  static deleteUser(username) {
    if (username === 'admin') {
      Utils.showToast('Cannot delete admin', 'error');
      return;
    }
    if (confirm(`Delete user ${username} and all their data?`)) {
      StorageManager.deleteUser(username);
      Utils.showToast('User deleted', 'success');
      this.renderUsers();
      this.renderInventory();
    }
  }

  static renderUsers() {
    if (!this.usersList) return;

    const users = StorageManager.getUsers();
    this.usersList.innerHTML = '';

    users.forEach(u => {
      if (u.role === 'admin') return;

      const el = document.createElement('div');
      el.className = 'user-row';
      el.innerHTML = `
                <div>
                    <strong>${u.username}</strong> <span style="color:var(--text-muted)">(${u.names})</span>
                    <div style="font-size:0.85rem; color:var(--text-muted)">${u.phone}</div>
                </div>
                <button class="btn btn-danger sm" onclick="AdminManager.deleteUser('${u.username}')">
                    Delete
                </button>
            `;
      this.usersList.appendChild(el);
    });

    if (users.length <= 1) {
      this.usersList.innerHTML = '<p class="text-muted">No registered users.</p>';
    }
  }

  static renderInventory() {
    if (!this.adminInventoryList) return;

    const allInventory = StorageManager.getAllInventory();
    let flatList = [];

    // Flatten structure: { user: [items] } -> [{...item, owner: user}]
    for (const [owner, items] of Object.entries(allInventory)) {
      items.forEach(item => {
        flatList.push({ ...item, owner });
      });
    }

    const search = this.adminSearchInput.value.toLowerCase();
    const filter = this.adminFilterStatus.value;

    const filtered = flatList.filter(i => {
      const matchesSearch = i.name.toLowerCase().includes(search) || i.owner.toLowerCase().includes(search);
      const matchesFilter = filter === 'All' || i.status === filter;
      return matchesSearch && matchesFilter;
    });

    this.adminInventoryList.innerHTML = '';
    if (filtered.length === 0) {
      this.adminInventoryList.innerHTML = '<p style="text-align:center; padding:20px;">No items found.</p>';
      return;
    }

    filtered.forEach(item => {
      const el = document.createElement('div');
      el.className = 'item-card';
      el.innerHTML = `
                <div class="item-info">
                    <div style="font-size:0.8rem; color:var(--primary); margin-bottom:4px;">Owner: ${item.owner}</div>
                    <h3>${item.name}</h3>
                    <div class="item-meta">
                        <span>Qty: ${item.qty}</span>
                        <span>Price: $${item.price}</span>
                    </div>
                </div>
                <div>
                    <span class="badge ${item.status.toLowerCase().replace(/\s/g, '-')}">${item.status}</span>
                </div>
            `;
      this.adminInventoryList.appendChild(el);
    });
  }
}
