import React, { useState, useEffect, createContext, useContext } from 'react';
import './App.css';

const API_BASE = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

// Auth Context
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
  }, [token]);

  const login = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', authToken);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// API Helper
const apiCall = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Something went wrong');
  }

  return response.json();
};

// Login Component
const LoginForm = () => {
  const { login } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const data = isLogin 
        ? { username: formData.username, password: formData.password }
        : formData;

      const response = await apiCall(endpoint, {
        method: 'POST',
        body: JSON.stringify(data),
      });

      login(response.user, response.access_token);
    } catch (error) {
      alert(error.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">💰 FinanceFlow</h1>
          <p className="text-gray-600">Manage your finances with ease</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <input
              type="text"
              placeholder="Username"
              value={formData.username}
              onChange={(e) => setFormData({...formData, username: e.target.value})}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>

          {!isLogin && (
            <div>
              <input
                type="email"
                placeholder="Email"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
          )}

          <div>
            <input
              type="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Processing...' : (isLogin ? 'Login' : 'Sign Up')}
          </button>
        </form>

        <p className="text-center mt-6 text-gray-600">
          {isLogin ? "Don't have an account?" : "Already have an account?"}
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="text-blue-600 ml-1 hover:underline"
          >
            {isLogin ? 'Sign Up' : 'Login'}
          </button>
        </p>
      </div>
    </div>
  );
};

// Dashboard Component
const Dashboard = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [insights, setInsights] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [transactionsData, categoriesData, budgetsData, goalsData, analyticsData] = await Promise.all([
        apiCall('/api/transactions'),
        apiCall('/api/categories'),
        apiCall('/api/budgets'),
        apiCall('/api/savings-goals'),
        apiCall('/api/analytics/summary'),
      ]);

      setTransactions(transactionsData);
      setCategories(categoriesData);
      setBudgets(budgetsData);
      setSavingsGoals(goalsData);
      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const getAIInsights = async () => {
    setLoading(true);
    try {
      const response = await apiCall('/api/insights', {
        method: 'POST',
        body: JSON.stringify({ period: 'this_month' }),
      });
      setInsights(response.insight);
    } catch (error) {
      setInsights('Unable to generate insights at the moment.');
    }
    setLoading(false);
  };

  // Overview Tab
  const OverviewTab = () => (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-r from-green-400 to-green-600 rounded-xl p-6 text-white">
          <h3 className="text-lg font-semibold opacity-90">Total Income</h3>
          <p className="text-3xl font-bold">₹{analytics?.total_income?.toFixed(2) || '0.00'}</p>
        </div>
        <div className="bg-gradient-to-r from-red-400 to-red-600 rounded-xl p-6 text-white">
          <h3 className="text-lg font-semibold opacity-90">Total Expenses</h3>
          <p className="text-3xl font-bold">₹{analytics?.total_expenses?.toFixed(2) || '0.00'}</p>
        </div>
        <div className="bg-gradient-to-r from-blue-400 to-blue-600 rounded-xl p-6 text-white">
          <h3 className="text-lg font-semibold opacity-90">Net Amount</h3>
          <p className="text-3xl font-bold">₹{analytics?.net_amount?.toFixed(2) || '0.00'}</p>
        </div>
      </div>

      {/* AI Insights */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold text-gray-800">🤖 AI Spending Insights</h3>
          <button
            onClick={getAIInsights}
            disabled={loading}
            className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Generating...' : 'Get Insights'}
          </button>
        </div>
        <div className="bg-purple-50 rounded-lg p-4">
          <p className="text-gray-700 leading-relaxed">
            {insights || 'Click "Get Insights" to receive AI-powered analysis of your spending patterns.'}
          </p>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h3 className="text-xl font-semibold text-gray-800 mb-4">Recent Transactions</h3>
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {transactions.slice(0, 10).map((transaction) => (
            <div key={transaction.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
              <div>
                <p className="font-medium text-gray-800">{transaction.description}</p>
                <p className="text-sm text-gray-500">{transaction.category_name} • {transaction.date}</p>
              </div>
              <span className={`font-semibold ${transaction.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                {transaction.type === 'income' ? '+' : '-'}₹{transaction.amount.toFixed(2)}
              </span>
            </div>
          ))}
          {transactions.length === 0 && (
            <p className="text-gray-500 text-center py-8">No transactions yet. Add your first transaction!</p>
          )}
        </div>
      </div>
    </div>
  );

  // Transactions Tab
  const TransactionsTab = () => {
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
      amount: '',
      category_id: '',
      category_name: '',
      description: '',
      date: new Date().toISOString().split('T')[0],
      type: 'expense'
    });

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        const category = categories.find(c => c.id === formData.category_id);
        await apiCall('/api/transactions', {
          method: 'POST',
          body: JSON.stringify({
            ...formData,
            amount: parseFloat(formData.amount),
            category_name: category?.name || ''
          }),
        });
        setFormData({
          amount: '',
          category_id: '',
          category_name: '',
          description: '',
          date: new Date().toISOString().split('T')[0],
          type: 'expense'
        });
        setShowForm(false);
        fetchData();
      } catch (error) {
        alert(error.message);
      }
    };

    const deleteTransaction = async (id) => {
      if (window.confirm('Are you sure you want to delete this transaction?')) {
        try {
          await apiCall(`/api/transactions/${id}`, { method: 'DELETE' });
          fetchData();
        } catch (error) {
          alert(error.message);
        }
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-800">Transactions</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {showForm ? 'Cancel' : 'Add Transaction'}
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h3 className="text-lg font-semibold mb-4">Add New Transaction</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({...formData, amount: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({...formData, type: e.target.value, category_id: ''})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                <select
                  value={formData.category_id}
                  onChange={(e) => setFormData({...formData, category_id: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.filter(c => c.type === formData.type).map(category => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({...formData, date: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors"
                >
                  Add Transaction
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border">
          <div className="p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">All Transactions</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="flex justify-between items-center p-4 border rounded-lg hover:bg-gray-50">
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <h4 className="font-medium text-gray-800">{transaction.description}</h4>
                      <span className={`font-semibold text-lg ${transaction.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                        {transaction.type === 'income' ? '+' : '-'}₹{transaction.amount.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">{transaction.category_name} • {transaction.date}</p>
                  </div>
                  <button
                    onClick={() => deleteTransaction(transaction.id)}
                    className="ml-4 text-red-600 hover:text-red-800 p-2"
                  >
                    🗑️
                  </button>
                </div>
              ))}
              {transactions.length === 0 && (
                <p className="text-gray-500 text-center py-8">No transactions found.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Budget Tab
  const BudgetTab = () => {
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
      category_id: '',
      category_name: '',
      limit_amount: '',
      period: 'monthly'
    });

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        const category = categories.find(c => c.id === formData.category_id);
        await apiCall('/api/budgets', {
          method: 'POST',
          body: JSON.stringify({
            ...formData,
            limit_amount: parseFloat(formData.limit_amount),
            category_name: category?.name || ''
          }),
        });
        setFormData({
          category_id: '',
          category_name: '',
          limit_amount: '',
          period: 'monthly'
        });
        setShowForm(false);
        fetchData();
      } catch (error) {
        alert(error.message);
      }
    };

    const deleteBudget = async (id) => {
      if (window.confirm('Are you sure you want to delete this budget?')) {
        try {
          await apiCall(`/api/budgets/${id}`, { method: 'DELETE' });
          fetchData();
        } catch (error) {
          alert(error.message);
        }
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-800">Budgets</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {showForm ? 'Cancel' : 'Create Budget'}
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h3 className="text-lg font-semibold mb-4">Create New Budget</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                <select
                  value={formData.category_id}
                  onChange={(e) => setFormData({...formData, category_id: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.filter(c => c.type === 'expense').map(category => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Budget Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.limit_amount}
                  onChange={(e) => setFormData({...formData, limit_amount: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Period</label>
                <select
                  value={formData.period}
                  onChange={(e) => setFormData({...formData, period: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <div>
                <button
                  type="submit"
                  className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors mt-6"
                >
                  Create Budget
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgets.map((budget) => {
            const percentage = budget.limit_amount > 0 ? (budget.current_spent / budget.limit_amount) * 100 : 0;
            const isOverBudget = percentage > 100;
            
            return (
              <div key={budget.id} className="bg-white rounded-xl shadow-sm border p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">{budget.category_name}</h3>
                  <button
                    onClick={() => deleteBudget(budget.id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    🗑️
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Spent: ₹{budget.current_spent.toFixed(2)}</span>
                    <span>Budget: ₹{budget.limit_amount.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full transition-all ${
                        isOverBudget ? 'bg-red-500' : percentage > 80 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className={isOverBudget ? 'text-red-600' : 'text-gray-600'}>
                      {percentage.toFixed(1)}% used
                    </span>
                    <span className="text-gray-500 capitalize">{budget.period}</span>
                  </div>
                  {isOverBudget && (
                    <p className="text-red-600 text-sm font-medium">⚠️ Over budget by ${(budget.current_spent - budget.limit_amount).toFixed(2)}</p>
                  )}
                </div>
              </div>
            );
          })}
          {budgets.length === 0 && (
            <div className="col-span-full text-center py-12">
              <p className="text-gray-500">No budgets created yet. Create your first budget to track spending limits!</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Savings Goals Tab
  const SavingsTab = () => {
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
      title: '',
      target_amount: '',
      deadline: ''
    });
    const [depositAmount, setDepositAmount] = useState('');
    const [depositGoalId, setDepositGoalId] = useState('');

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        await apiCall('/api/savings-goals', {
          method: 'POST',
          body: JSON.stringify({
            ...formData,
            target_amount: parseFloat(formData.target_amount)
          }),
        });
        setFormData({
          title: '',
          target_amount: '',
          deadline: ''
        });
        setShowForm(false);
        fetchData();
      } catch (error) {
        alert(error.message);
      }
    };

    const handleDeposit = async (goalId) => {
      if (!depositAmount || parseFloat(depositAmount) <= 0) {
        alert('Please enter a valid amount');
        return;
      }
      
      try {
        await apiCall(`/api/savings-goals/${goalId}/deposit`, {
          method: 'PUT',
          body: JSON.stringify({ amount: parseFloat(depositAmount) }),
        });
        setDepositAmount('');
        setDepositGoalId('');
        fetchData();
      } catch (error) {
        alert(error.message);
      }
    };

    const deleteGoal = async (id) => {
      if (window.confirm('Are you sure you want to delete this savings goal?')) {
        try {
          await apiCall(`/api/savings-goals/${id}`, { method: 'DELETE' });
          fetchData();
        } catch (error) {
          alert(error.message);
        }
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-800">Savings Goals</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {showForm ? 'Cancel' : 'New Goal'}
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h3 className="text-lg font-semibold mb-4">Create New Savings Goal</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Goal Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Target Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.target_amount}
                  onChange={(e) => setFormData({...formData, target_amount: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Target Date</label>
                <input
                  type="date"
                  value={formData.deadline}
                  onChange={(e) => setFormData({...formData, deadline: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <button
                  type="submit"
                  className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors mt-6"
                >
                  Create Goal
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savingsGoals.map((goal) => {
            const percentage = goal.target_amount > 0 ? (goal.current_amount / goal.target_amount) * 100 : 0;
            const isCompleted = percentage >= 100;
            
            return (
              <div key={goal.id} className="bg-white rounded-xl shadow-sm border p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">{goal.title}</h3>
                  <button
                    onClick={() => deleteGoal(goal.id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    🗑️
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Saved: ${goal.current_amount.toFixed(2)}</span>
                    <span>Target: ${goal.target_amount.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full transition-all ${
                        isCompleted ? 'bg-green-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{percentage.toFixed(1)}% complete</span>
                    <span className="text-gray-500">{goal.deadline}</span>
                  </div>
                  {isCompleted && (
                    <p className="text-green-600 text-sm font-medium">🎉 Goal achieved!</p>
                  )}
                  
                  {/* Deposit Section */}
                  <div className="mt-4 pt-3 border-t">
                    {depositGoalId === goal.id ? (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          placeholder="Amount"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        />
                        <button
                          onClick={() => handleDeposit(goal.id)}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700"
                        >
                          Add
                        </button>
                        <button
                          onClick={() => setDepositGoalId('')}
                          className="bg-gray-400 text-white px-3 py-2 rounded-lg text-sm hover:bg-gray-500"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDepositGoalId(goal.id)}
                        className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors"
                      >
                        + Add Money
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {savingsGoals.length === 0 && (
            <div className="col-span-full text-center py-12">
              <p className="text-gray-500">No savings goals yet. Create your first goal and start saving!</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Analytics Tab
  const AnalyticsTab = () => {
    if (!analytics) return <div>Loading analytics...</div>;

    const expenseEntries = Object.entries(analytics.category_expenses || {});
    const incomeEntries = Object.entries(analytics.category_income || {});

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-800">Analytics Dashboard</h2>
        
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-gradient-to-r from-green-400 to-green-600 rounded-xl p-6 text-white">
            <h3 className="text-sm font-semibold opacity-90">TOTAL INCOME</h3>
            <p className="text-2xl font-bold">${analytics.total_income?.toFixed(2)}</p>
          </div>
          <div className="bg-gradient-to-r from-red-400 to-red-600 rounded-xl p-6 text-white">
            <h3 className="text-sm font-semibold opacity-90">TOTAL EXPENSES</h3>
            <p className="text-2xl font-bold">${analytics.total_expenses?.toFixed(2)}</p>
          </div>
          <div className="bg-gradient-to-r from-blue-400 to-blue-600 rounded-xl p-6 text-white">
            <h3 className="text-sm font-semibold opacity-90">NET AMOUNT</h3>
            <p className="text-2xl font-bold">${analytics.net_amount?.toFixed(2)}</p>
          </div>
          <div className="bg-gradient-to-r from-purple-400 to-purple-600 rounded-xl p-6 text-white">
            <h3 className="text-sm font-semibold opacity-90">PERIOD</h3>
            <p className="text-lg font-bold">{analytics.period}</p>
          </div>
        </div>

        {/* Expense Breakdown */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Expense Breakdown</h3>
          {expenseEntries.length > 0 ? (
            <div className="space-y-4">
              {expenseEntries.map(([category, amount]) => {
                const percentage = analytics.total_expenses > 0 ? (amount / analytics.total_expenses) * 100 : 0;
                return (
                  <div key={category} className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">{category}</span>
                      <span className="text-gray-900 font-semibold">${amount.toFixed(2)} ({percentage.toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-red-400 to-red-600 h-2 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No expense data available for this period.</p>
          )}
        </div>

        {/* Income Breakdown */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Income Breakdown</h3>
          {incomeEntries.length > 0 ? (
            <div className="space-y-4">
              {incomeEntries.map(([category, amount]) => {
                const percentage = analytics.total_income > 0 ? (amount / analytics.total_income) * 100 : 0;
                return (
                  <div key={category} className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">{category}</span>
                      <span className="text-gray-900 font-semibold">${amount.toFixed(2)} ({percentage.toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-green-400 to-green-600 h-2 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No income data available for this period.</p>
          )}
        </div>

        {/* Budget Status */}
        {budgets.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h3 className="text-xl font-semibold text-gray-800 mb-6">Budget Status</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {budgets.map((budget) => {
                const percentage = budget.limit_amount > 0 ? (budget.current_spent / budget.limit_amount) * 100 : 0;
                const isOverBudget = percentage > 100;
                
                return (
                  <div key={budget.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="font-medium text-gray-800">{budget.category_name}</h4>
                      <span className={`text-sm font-semibold ${isOverBudget ? 'text-red-600' : 'text-gray-600'}`}>
                        {percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          isOverBudget ? 'bg-red-500' : percentage > 80 ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${Math.min(percentage, 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>${budget.current_spent.toFixed(2)} spent</span>
                      <span>${budget.limit_amount.toFixed(2)} budget</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const tabs = [
    { id: 'overview', name: 'Overview', icon: '📊' },
    { id: 'transactions', name: 'Transactions', icon: '💳' },
    { id: 'budgets', name: 'Budgets', icon: '🎯' },
    { id: 'savings', name: 'Savings', icon: '💰' },
    { id: 'analytics', name: 'Analytics', icon: '📈' }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">💰 FinanceFlow</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-600">Welcome, {user.username}!</span>
              <button
                onClick={logout}
                className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-3 py-4 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span>{tab.icon}</span>
                <span className="font-medium">{tab.name}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'transactions' && <TransactionsTab />}
        {activeTab === 'budgets' && <BudgetTab />}
        {activeTab === 'savings' && <SavingsTab />}
        {activeTab === 'analytics' && <AnalyticsTab />}
      </main>
    </div>
  );
};

// Main App Component
function App() {
  const { user } = useAuth();

  return (
    <div className="App">
      {user ? <Dashboard /> : <LoginForm />}
    </div>
  );
}

// Wrap App with AuthProvider
export default function AppWithProvider() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}