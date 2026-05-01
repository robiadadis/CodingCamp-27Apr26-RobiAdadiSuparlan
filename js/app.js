/**
 * Expense & Budget Visualizer
 * Pure client-side personal finance tracker
 * All data persisted in localStorage
 */

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES = [
  'Food',
  'Transport',
  'Housing',
  'Entertainment',
  'Health',
  'Shopping',
  'Education',
  'Other',
];

// ============================================================================
// App Namespace
// ============================================================================

const App = {};

// ============================================================================
// Storage Module
// ============================================================================

App.Storage = (function() {
  const EXPENSES_KEY = 'ebv_expenses_v1';
  const BUDGETS_KEY = 'ebv_budgets_v1';

  /**
   * Load expenses and budgets from localStorage
   * @returns {{ expenses: Array, budgets: Array }}
   */
  function load() {
    const result = {
      expenses: [],
      budgets: []
    };

    // Load expenses
    try {
      const expensesData = localStorage.getItem(EXPENSES_KEY);
      if (expensesData) {
        const parsed = JSON.parse(expensesData);
        // Validate that it's an array
        if (Array.isArray(parsed)) {
          result.expenses = parsed;
        } else {
          console.warn('Invalid expenses data in localStorage: expected array, got', typeof parsed);
        }
      }
    } catch (error) {
      console.warn('Failed to load expenses from localStorage:', error.message);
    }

    // Load budgets
    try {
      const budgetsData = localStorage.getItem(BUDGETS_KEY);
      if (budgetsData) {
        const parsed = JSON.parse(budgetsData);
        // Validate that it's an array
        if (Array.isArray(parsed)) {
          result.budgets = parsed;
        } else {
          console.warn('Invalid budgets data in localStorage: expected array, got', typeof parsed);
        }
      }
    } catch (error) {
      console.warn('Failed to load budgets from localStorage:', error.message);
    }

    return result;
  }

  /**
   * Save expenses and budgets to localStorage
   * @param {{ expenses: Array, budgets: Array }} data
   */
  function save(data) {
    try {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(data.expenses));
      localStorage.setItem(BUDGETS_KEY, JSON.stringify(data.budgets));
    } catch (error) {
      if (error.name === 'QuotaExceededError') {
        showStorageQuotaError();
      } else {
        console.error('Failed to save data to localStorage:', error.message);
      }
    }
  }

  /**
   * Clear all app data from localStorage
   */
  function clear() {
    localStorage.removeItem(EXPENSES_KEY);
    localStorage.removeItem(BUDGETS_KEY);
  }

  /**
   * Show a non-blocking toast notification for storage quota errors
   */
  function showStorageQuotaError() {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = 'toast toast-error';
    toast.setAttribute('role', 'alert');
    toast.textContent = 'Storage quota exceeded. Unable to save data. Please free up space or delete old expenses.';
    
    // Add to document
    document.body.appendChild(toast);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 5000);
  }

  return {
    load,
    save,
    clear
  };
})();

// ============================================================================
// Validation Module
// ============================================================================

App.Validation = (function() {
  /**
   * Validate expense form data
   * @param {{ amount: string|number, category: string, description: string, date: string }} formData
   * @returns {{ valid: boolean, errors: { [field: string]: string } }}
   */
  function validateExpense(formData) {
    const errors = {};

    // Validate amount
    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      errors.amount = 'Amount must be a positive number';
    }

    // Validate category
    if (!formData.category || formData.category.trim() === '') {
      errors.category = 'Category is required';
    } else if (!CATEGORIES.includes(formData.category)) {
      errors.category = 'Invalid category selected';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }

  /**
   * Validate budget form data
   * @param {{ amount: string|number, category: string, month: number, year: number }} formData
   * @returns {{ valid: boolean, errors: { [field: string]: string } }}
   */
  function validateBudget(formData) {
    const errors = {};

    // Validate amount
    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      errors.amount = 'Amount must be a positive number';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }

  return {
    validateExpense,
    validateBudget
  };
})();

// ============================================================================
// State Module
// ============================================================================

App.State = (function() {
  const now = new Date();
  
  return {
    expenses: [],
    budgets: [],
    filter: {
      month: now.getMonth() + 1,  // 1-12
      year: now.getFullYear(),
      category: null
    }
  };
})();

/**
 * Initialize state from localStorage
 */
App.initState = function() {
  const data = App.Storage.load();
  App.State.expenses = data.expenses;
  App.State.budgets = data.budgets;
};

// ============================================================================
// Budget Operations
// ============================================================================

App.Budgets = (function() {
  /**
   * Add or update a budget (upsert operation)
   * Finds existing budget matching (category, month, year); overwrites if found, pushes if not
   * @param {{ category: string, amount: number, month: number, year: number }} budgetData
   * @returns {boolean} True if operation was successful
   */
  function upsertBudget(budgetData) {
    const budget = {
      category: budgetData.category,
      amount: parseFloat(budgetData.amount),
      month: budgetData.month,
      year: budgetData.year
    };
    
    // Find existing budget with matching (category, month, year)
    const existingIndex = App.State.budgets.findIndex(
      b => b.category === budget.category && 
           b.month === budget.month && 
           b.year === budget.year
    );
    
    if (existingIndex !== -1) {
      // Overwrite existing budget
      App.State.budgets[existingIndex] = budget;
    } else {
      // Push new budget
      App.State.budgets.push(budget);
    }
    
    // Save to localStorage
    App.Storage.save({
      expenses: App.State.expenses,
      budgets: App.State.budgets
    });
    
    return true;
  }

  return {
    upsertBudget
  };
})();

// ============================================================================
// Expense Operations
// ============================================================================

App.Expenses = (function() {
  /**
   * Add a new expense
   * @param {{ amount: number, category: string, description: string, date: string }} expenseData
   * @returns {string} The ID of the newly created expense
   */
  function addExpense(expenseData) {
    const expense = {
      id: crypto.randomUUID(),
      amount: parseFloat(expenseData.amount),
      category: expenseData.category,
      description: expenseData.description || '',
      date: expenseData.date
    };
    
    App.State.expenses.push(expense);
    App.Storage.save({
      expenses: App.State.expenses,
      budgets: App.State.budgets
    });
    
    return expense.id;
  }

  /**
   * Delete an expense by ID
   * @param {string} id
   * @returns {boolean} True if expense was found and deleted
   */
  function deleteExpense(id) {
    const initialLength = App.State.expenses.length;
    App.State.expenses = App.State.expenses.filter(expense => expense.id !== id);
    
    if (App.State.expenses.length < initialLength) {
      App.Storage.save({
        expenses: App.State.expenses,
        budgets: App.State.budgets
      });
      return true;
    }
    
    return false;
  }

  /**
   * Edit an existing expense
   * @param {string} id
   * @param {{ amount: number, category: string, description: string, date: string }} updatedData
   * @returns {boolean} True if expense was found and updated
   */
  function editExpense(id, updatedData) {
    const expense = App.State.expenses.find(exp => exp.id === id);
    
    if (!expense) {
      return false;
    }
    
    // Update fields
    expense.amount = parseFloat(updatedData.amount);
    expense.category = updatedData.category;
    expense.description = updatedData.description || '';
    expense.date = updatedData.date;
    
    App.Storage.save({
      expenses: App.State.expenses,
      budgets: App.State.budgets
    });
    
    return true;
  }

  /**
   * Get filtered expenses based on current filter state
   * Filters by month, year, and optionally by category
   * Returns expenses sorted by date descending (most recent first)
   * @returns {Array} Filtered and sorted expense array
   */
  function getFilteredExpenses() {
    const { month, year, category } = App.State.filter;
    
    let filtered = App.State.expenses.filter(expense => {
      // Parse the expense date (YYYY-MM-DD format)
      const expenseDate = new Date(expense.date + 'T00:00:00');
      const expenseMonth = expenseDate.getMonth() + 1; // getMonth() returns 0-11
      const expenseYear = expenseDate.getFullYear();
      
      // Filter by month and year
      if (expenseMonth !== month || expenseYear !== year) {
        return false;
      }
      
      // Filter by category if specified
      if (category !== null && expense.category !== category) {
        return false;
      }
      
      return true;
    });
    
    // Sort by date descending (most recent first)
    filtered.sort((a, b) => {
      // Compare dates as strings (YYYY-MM-DD format sorts correctly lexicographically)
      if (a.date > b.date) return -1;
      if (a.date < b.date) return 1;
      return 0;
    });
    
    return filtered;
  }

  return {
    addExpense,
    deleteExpense,
    editExpense,
    getFilteredExpenses
  };
})();


// ============================================================================
// Derived Data Computation
// ============================================================================

App.DerivedData = (function() {
  /**
   * Compute derived data from filtered expenses and budgets
   * @returns {{
   *   spendingByCategory: { [category: string]: number },
   *   budgetByCategory: { [category: string]: number | null },
   *   totalSpending: number,
   *   remainingByCategory: { [category: string]: number | null },
   *   overBudgetCategories: string[]
   * }}
   */
  function compute() {
    const filteredExpenses = App.Expenses.getFilteredExpenses();
    const { month, year } = App.State.filter;
    
    // Initialize spending by category
    const spendingByCategory = {};
    CATEGORIES.forEach(cat => {
      spendingByCategory[cat] = 0;
    });
    
    // Sum up spending per category from filtered expenses
    filteredExpenses.forEach(expense => {
      if (spendingByCategory[expense.category] !== undefined) {
        spendingByCategory[expense.category] += expense.amount;
      } else {
        // Handle unknown categories (treat as 'Other')
        spendingByCategory['Other'] = (spendingByCategory['Other'] || 0) + expense.amount;
      }
    });
    
    // Compute total spending
    const totalSpending = Object.values(spendingByCategory).reduce((sum, amount) => sum + amount, 0);
    
    // Get budgets for the current filter period
    const budgetByCategory = {};
    CATEGORIES.forEach(cat => {
      const budget = App.State.budgets.find(
        b => b.category === cat && b.month === month && b.year === year
      );
      budgetByCategory[cat] = budget ? budget.amount : null;
    });
    
    // Compute remaining budget per category
    const remainingByCategory = {};
    CATEGORIES.forEach(cat => {
      if (budgetByCategory[cat] !== null) {
        remainingByCategory[cat] = budgetByCategory[cat] - spendingByCategory[cat];
      } else {
        remainingByCategory[cat] = null;
      }
    });
    
    // Identify over-budget categories
    const overBudgetCategories = [];
    CATEGORIES.forEach(cat => {
      if (budgetByCategory[cat] !== null && spendingByCategory[cat] > budgetByCategory[cat]) {
        overBudgetCategories.push(cat);
      }
    });
    
    return {
      spendingByCategory,
      budgetByCategory,
      totalSpending,
      remainingByCategory,
      overBudgetCategories
    };
  }

  return {
    compute
  };
})();

// ============================================================================
// View Module
// ============================================================================

App.View = (function() {
  /**
   * Render the expense list from filtered, sorted expenses
   * @param {Array} expenses - Filtered and sorted expense array
   */
  function renderExpenseList(expenses) {
    const emptyState = document.getElementById('expense-list-empty');
    const table = document.getElementById('expense-table');
    const tbody = document.getElementById('expense-table-body');
    
    // Clear existing rows
    tbody.innerHTML = '';
    
    // Show empty state or table based on whether we have expenses
    if (expenses.length === 0) {
      emptyState.hidden = false;
      table.hidden = true;
      return;
    }
    
    emptyState.hidden = true;
    table.hidden = false;
    
    // Build table rows dynamically
    expenses.forEach(expense => {
      const row = document.createElement('tr');
      
      // Date cell
      const dateCell = document.createElement('td');
      dateCell.textContent = expense.date;
      row.appendChild(dateCell);
      
      // Category cell
      const categoryCell = document.createElement('td');
      categoryCell.textContent = expense.category;
      row.appendChild(categoryCell);
      
      // Description cell
      const descriptionCell = document.createElement('td');
      descriptionCell.textContent = expense.description || '—';
      row.appendChild(descriptionCell);
      
      // Amount cell
      const amountCell = document.createElement('td');
      amountCell.textContent = `$${expense.amount.toFixed(2)}`;
      row.appendChild(amountCell);
      
      // Actions cell
      const actionsCell = document.createElement('td');
      actionsCell.className = 'expense-table__actions';
      
      // Edit button
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--small btn--secondary';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('aria-label', `Edit expense: ${expense.description || expense.category}`);
      editBtn.addEventListener('click', () => {
        // TODO: Wire to controller in task 12
        if (App.Controller && App.Controller.handleEditExpense) {
          App.Controller.handleEditExpense(expense.id);
        }
      });
      actionsCell.appendChild(editBtn);
      
      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn--small btn--danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', `Delete expense: ${expense.description || expense.category}`);
      deleteBtn.addEventListener('click', () => {
        // TODO: Wire to controller in task 12
        if (App.Controller && App.Controller.handleDeleteExpense) {
          App.Controller.handleDeleteExpense(expense.id);
        }
      });
      actionsCell.appendChild(deleteBtn);
      
      row.appendChild(actionsCell);
      tbody.appendChild(row);
    });
  }

  /**
   * Render the dashboard summary with total spending and per-category budget status
   * @param {{
   *   totalSpending: number,
   *   spendingByCategory: { [category: string]: number },
   *   budgetByCategory: { [category: string]: number | null },
   *   remainingByCategory: { [category: string]: number | null },
   *   overBudgetCategories: string[]
   * }} data - Derived data from DerivedData.compute()
   */
  function renderDashboardSummary(data) {
    // Render total spending
    const totalSpendingValue = document.getElementById('total-spending-value');
    totalSpendingValue.textContent = `$${data.totalSpending.toFixed(2)}`;
    
    // Render per-category summary cards
    const categorySummaryContainer = document.getElementById('category-summary-cards');
    categorySummaryContainer.innerHTML = '';
    
    CATEGORIES.forEach(category => {
      const spending = data.spendingByCategory[category] || 0;
      const budget = data.budgetByCategory[category];
      const remaining = data.remainingByCategory[category];
      const isOverBudget = data.overBudgetCategories.includes(category);
      
      // Create summary card
      const card = document.createElement('div');
      card.className = 'summary-card';
      
      // Add over-budget class if applicable
      if (isOverBudget) {
        card.classList.add('summary-card--over-budget');
      }
      
      // Category label
      const label = document.createElement('span');
      label.className = 'summary-card__label';
      label.textContent = category;
      card.appendChild(label);
      
      // Value display
      const value = document.createElement('span');
      value.className = 'summary-card__value';
      
      if (budget !== null) {
        // Show remaining budget
        value.textContent = `$${remaining.toFixed(2)}`;
        value.setAttribute('aria-label', `${category}: $${remaining.toFixed(2)} remaining of $${budget.toFixed(2)} budget`);
        
        // Add additional context text
        const context = document.createElement('span');
        context.style.fontSize = 'var(--font-size-xs)';
        context.style.color = 'var(--color-neutral-600)';
        context.style.fontWeight = 'var(--font-weight-normal)';
        context.textContent = ` / $${budget.toFixed(2)}`;
        value.appendChild(context);
      } else {
        // No budget set - show spending only
        value.textContent = `$${spending.toFixed(2)}`;
        value.setAttribute('aria-label', `${category}: $${spending.toFixed(2)} spent (no budget set)`);
        
        // Add "no budget" indicator
        const noBudget = document.createElement('span');
        noBudget.style.fontSize = 'var(--font-size-xs)';
        noBudget.style.color = 'var(--color-neutral-500)';
        noBudget.style.fontWeight = 'var(--font-weight-normal)';
        noBudget.style.fontStyle = 'italic';
        noBudget.textContent = ' (no budget)';
        value.appendChild(noBudget);
      }
      
      card.appendChild(value);
      categorySummaryContainer.appendChild(card);
    });
  }

  /**
   * Show a form validation error for a specific field
   * @param {string} fieldId - The ID of the form field (e.g., 'expense-amount')
   * @param {string} message - The error message to display
   */
  function showFormError(fieldId, message) {
    // Find the error span associated with this field
    const errorSpan = document.getElementById(`${fieldId}-error`);
    if (!errorSpan) {
      console.warn(`Error span not found for field: ${fieldId}`);
      return;
    }
    
    // Set the error message
    errorSpan.textContent = message;
    
    // Mark the input as invalid
    const input = document.getElementById(fieldId);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
    }
  }

  /**
   * Clear all form validation errors
   */
  function clearFormErrors() {
    // Find all error spans with role="alert"
    const errorSpans = document.querySelectorAll('.form-error[role="alert"]');
    
    errorSpans.forEach(span => {
      span.textContent = '';
    });
    
    // Remove aria-invalid from all form inputs
    const inputs = document.querySelectorAll('.form-input[aria-invalid="true"], .form-select[aria-invalid="true"]');
    inputs.forEach(input => {
      input.removeAttribute('aria-invalid');
    });
  }

  /**
   * Render the pie chart on the canvas
   * @param {HTMLCanvasElement} canvas - The canvas element
   * @param {{spendingByCategory: Object, totalSpending: number}} data - Derived data
   */
  function renderPieChart(canvas, data) {
    // Check if canvas context is available
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      // Show fallback message
      const fallback = document.createElement('p');
      fallback.className = 'chart-fallback';
      fallback.textContent = 'Canvas is not supported in your browser.';
      fallback.setAttribute('role', 'alert');
      canvas.parentNode.insertBefore(fallback, canvas.nextSibling);
      canvas.hidden = true;
      return;
    }
    
    // Prepare segments for pie chart
    const segments = [];
    CATEGORIES.forEach(category => {
      const value = data.spendingByCategory[category] || 0;
      if (value > 0) {
        segments.push({
          category: category,
          value: value,
          proportion: data.totalSpending > 0 ? value / data.totalSpending : 0
        });
      }
    });
    
    // Draw the pie chart
    App.Charts.drawPie(ctx, segments);
  }

  /**
   * Render the bar chart on the canvas
   * @param {HTMLCanvasElement} canvas - The canvas element
   * @param {{spendingByCategory: Object, budgetByCategory: Object, overBudgetCategories: Array}} data - Derived data
   */
  function renderBarChart(canvas, data) {
    // Check if canvas context is available
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      // Show fallback message
      const fallback = document.createElement('p');
      fallback.className = 'chart-fallback';
      fallback.textContent = 'Canvas is not supported in your browser.';
      fallback.setAttribute('role', 'alert');
      canvas.parentNode.insertBefore(fallback, canvas.nextSibling);
      canvas.hidden = true;
      return;
    }
    
    // Prepare bars for bar chart
    const bars = [];
    CATEGORIES.forEach(category => {
      const spending = data.spendingByCategory[category] || 0;
      const budget = data.budgetByCategory[category];
      const isOverBudget = data.overBudgetCategories.includes(category);
      
      // Only include categories with spending or budget
      if (spending > 0 || budget !== null) {
        bars.push({
          category: category,
          spending: spending,
          budget: budget,
          isOverBudget: isOverBudget
        });
      }
    });
    
    // Draw the bar chart
    App.Charts.drawBar(ctx, bars);
  }

  /**
   * Full re-render orchestration
   * Computes derived data and calls all rendering functions in sequence
   * Should be called after any data mutation (add/edit/delete expense or budget)
   */
  function render() {
    // 1. Get filtered expenses based on current filter state
    const filteredExpenses = App.Expenses.getFilteredExpenses();
    
    // 2. Compute derived data from filtered expenses and budgets
    const derivedData = App.DerivedData.compute();
    
    // 3. Render expense list
    renderExpenseList(filteredExpenses);
    
    // 4. Render dashboard summary
    renderDashboardSummary(derivedData);
    
    // 5. Render pie chart
    const pieCanvas = document.getElementById('pie-chart');
    if (pieCanvas) {
      renderPieChart(pieCanvas, derivedData);
    }
    
    // 6. Render bar chart
    const barCanvas = document.getElementById('bar-chart');
    if (barCanvas) {
      renderBarChart(barCanvas, derivedData);
    }
  }

  return {
    render,
    renderExpenseList,
    renderDashboardSummary,
    showFormError,
    clearFormErrors,
    renderPieChart,
    renderBarChart
  };
})();

// ============================================================================
// Charts Module
// ============================================================================

App.Charts = (function() {
  /**
   * Get a deterministic hex color for a category
   * @param {string} category - Category name from CATEGORIES
   * @returns {string} Hex color string (e.g., '#FF5733')
   */
  function getColorForCategory(category) {
    // Fixed color mapping for each category
    const colorMap = {
      'Food': '#FF6B6B',           // Red
      'Transport': '#4ECDC4',      // Teal
      'Housing': '#45B7D1',        // Blue
      'Entertainment': '#FFA07A',  // Light Salmon
      'Health': '#98D8C8',         // Mint
      'Shopping': '#F7DC6F',       // Yellow
      'Education': '#BB8FCE',      // Purple
      'Other': '#95A5A6'           // Gray
    };
    
    return colorMap[category] || colorMap['Other'];
  }

  /**
   * Draw a pie chart on the canvas
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
   * @param {Array<{category: string, value: number, proportion: number}>} segments - Pie segments
   */
  function drawPie(ctx, segments) {
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Guard against empty segments
    if (!segments || segments.length === 0 || segments.every(s => s.value === 0)) {
      ctx.fillStyle = '#333';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No expenses for this period', width / 2, height / 2);
      return;
    }
    
    // Calculate chart dimensions
    const centerX = width / 2;
    const centerY = height / 2 - 40; // Leave space for legend below
    const radius = Math.min(width, height - 100) / 3;
    
    // Draw pie segments
    let currentAngle = -Math.PI / 2; // Start at top (12 o'clock)
    
    segments.forEach(segment => {
      if (segment.value > 0) {
        const sliceAngle = 2 * Math.PI * segment.proportion;
        
        // Draw slice
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = getColorForCategory(segment.category);
        ctx.fill();
        
        // Draw slice border
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        currentAngle += sliceAngle;
      }
    });
    
    // Draw legend below the chart
    const legendY = centerY + radius + 30;
    const legendItemHeight = 20;
    const legendItemsPerRow = 4;
    const legendItemWidth = width / legendItemsPerRow;
    
    segments.forEach((segment, index) => {
      if (segment.value > 0) {
        const row = Math.floor(index / legendItemsPerRow);
        const col = index % legendItemsPerRow;
        const x = col * legendItemWidth + 20;
        const y = legendY + row * legendItemHeight;
        
        // Draw color box
        ctx.fillStyle = getColorForCategory(segment.category);
        ctx.fillRect(x, y, 12, 12);
        
        // Draw label
        ctx.fillStyle = '#333';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`${segment.category} (${(segment.proportion * 100).toFixed(1)}%)`, x + 18, y);
      }
    });
  }

  /**
   * Draw a bar chart on the canvas
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
   * @param {Array<{category: string, spending: number, budget: number|null, isOverBudget: boolean}>} bars - Bar data
   * @param {Object} options - Drawing options
   */
  function drawBar(ctx, bars, options = {}) {
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Guard against empty bars
    if (!bars || bars.length === 0) {
      ctx.fillStyle = '#333';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No expenses for this period', width / 2, height / 2);
      return;
    }
    
    // Chart dimensions
    const padding = { top: 40, right: 40, bottom: 80, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    // Find max value for scaling
    const maxValue = Math.max(
      ...bars.map(b => Math.max(b.spending, b.budget || 0)),
      1 // Minimum scale of 1 to avoid division by zero
    );
    
    // Calculate bar dimensions
    const barGroupWidth = chartWidth / bars.length;
    const barWidth = Math.min(barGroupWidth / 3, 40);
    const barSpacing = barWidth / 2;
    
    // Draw axes
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, padding.top + chartHeight);
    ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
    ctx.stroke();
    
    // Draw Y-axis labels and grid lines
    const ySteps = 5;
    ctx.fillStyle = '#666';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    
    for (let i = 0; i <= ySteps; i++) {
      const value = (maxValue / ySteps) * i;
      const y = padding.top + chartHeight - (chartHeight / ySteps) * i;
      
      // Draw label
      ctx.fillText(value.toFixed(0), padding.left - 10, y);
      
      // Draw grid line
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(padding.left + chartWidth, y);
        ctx.stroke();
      }
    }
    
    // Draw bars for each category
    bars.forEach((bar, index) => {
      const x = padding.left + index * barGroupWidth + barGroupWidth / 2;
      
      // Draw spending bar
      const spendingHeight = (bar.spending / maxValue) * chartHeight;
      const spendingY = padding.top + chartHeight - spendingHeight;
      
      ctx.fillStyle = bar.isOverBudget ? '#E74C3C' : getColorForCategory(bar.category);
      ctx.fillRect(x - barSpacing - barWidth, spendingY, barWidth, spendingHeight);
      
      // Draw budget bar (if budget is set)
      if (bar.budget !== null) {
        const budgetHeight = (bar.budget / maxValue) * chartHeight;
        const budgetY = padding.top + chartHeight - budgetHeight;
        
        ctx.fillStyle = '#95A5A6';
        ctx.fillRect(x + barSpacing, budgetY, barWidth, budgetHeight);
      }
      
      // Draw category label
      ctx.save();
      ctx.translate(x, padding.top + chartHeight + 10);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#333';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(bar.category, 0, 0);
      ctx.restore();
    });
    
    // Draw legend
    const legendY = 20;
    const legendX = padding.left + 10;
    
    // Spending legend
    ctx.fillStyle = '#4ECDC4';
    ctx.fillRect(legendX, legendY, 12, 12);
    ctx.fillStyle = '#333';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Spending', legendX + 18, legendY);
    
    // Budget legend
    ctx.fillStyle = '#95A5A6';
    ctx.fillRect(legendX + 100, legendY, 12, 12);
    ctx.fillStyle = '#333';
    ctx.fillText('Budget', legendX + 118, legendY);
    
    // Over-budget legend
    ctx.fillStyle = '#E74C3C';
    ctx.fillRect(legendX + 180, legendY, 12, 12);
    ctx.fillStyle = '#333';
    ctx.fillText('Over Budget', legendX + 198, legendY);
  }

  return {
    getColorForCategory,
    drawPie,
    drawBar
  };
})();

// ============================================================================
// Controller Module
// ============================================================================

App.Controller = (function() {
  /**
   * Handle expense form submission (add or edit)
   * @param {Event} event - Form submit event
   */
  function handleAddExpense(event) {
    event.preventDefault();
    
    // Clear previous errors
    App.View.clearFormErrors();
    
    // Read form values
    const form = document.getElementById('expense-form');
    const editId = document.getElementById('expense-edit-id').value;
    const amount = document.getElementById('expense-amount').value;
    const category = document.getElementById('expense-category').value;
    const description = document.getElementById('expense-description').value;
    const date = document.getElementById('expense-date').value;
    
    // Validate expense data
    const validation = App.Validation.validateExpense({
      amount,
      category,
      description,
      date
    });
    
    // If validation fails, show errors and stop
    if (!validation.valid) {
      Object.keys(validation.errors).forEach(field => {
        App.View.showFormError(`expense-${field}`, validation.errors[field]);
      });
      return;
    }
    
    // If in edit mode, update existing expense
    if (editId) {
      App.Expenses.editExpense(editId, {
        amount: parseFloat(amount),
        category,
        description,
        date
      });
    } else {
      // Add new expense
      App.Expenses.addExpense({
        amount: parseFloat(amount),
        category,
        description,
        date
      });
    }
    
    // Reset form and exit edit mode
    form.reset();
    document.getElementById('expense-edit-id').value = '';
    document.getElementById('expense-submit-btn').textContent = 'Add Expense';
    document.getElementById('expense-cancel-btn').hidden = true;
    
    // Re-render the view
    App.View.render();
  }

  /**
   * Handle editing an existing expense
   * Populates the form with expense values and switches to edit mode
   * @param {string} id - Expense ID
   */
  function handleEditExpense(id) {
    // Find the expense
    const expense = App.State.expenses.find(exp => exp.id === id);
    
    if (!expense) {
      console.warn('Expense not found:', id);
      return;
    }
    
    // Populate form fields
    document.getElementById('expense-edit-id').value = expense.id;
    document.getElementById('expense-amount').value = expense.amount;
    document.getElementById('expense-category').value = expense.category;
    document.getElementById('expense-description').value = expense.description;
    document.getElementById('expense-date').value = expense.date;
    
    // Switch form to edit mode
    document.getElementById('expense-submit-btn').textContent = 'Update Expense';
    document.getElementById('expense-cancel-btn').hidden = false;
    
    // Scroll to form
    document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    
    // Focus on amount field
    document.getElementById('expense-amount').focus();
  }

  /**
   * Handle deleting an expense
   * @param {string} id - Expense ID
   */
  function handleDeleteExpense(id) {
    // Confirm deletion
    const expense = App.State.expenses.find(exp => exp.id === id);
    if (!expense) {
      return;
    }
    
    const confirmMessage = `Delete expense: ${expense.description || expense.category} ($${expense.amount.toFixed(2)})?`;
    if (!confirm(confirmMessage)) {
      return;
    }
    
    // Delete the expense
    App.Expenses.deleteExpense(id);
    
    // Re-render the view
    App.View.render();
  }

  /**
   * Handle budget form submission
   * @param {Event} event - Form submit event
   */
  function handleAddBudget(event) {
    event.preventDefault();
    
    // Clear previous errors
    App.View.clearFormErrors();
    
    // Read form values
    const form = document.getElementById('budget-form');
    const category = document.getElementById('budget-category').value;
    const amount = document.getElementById('budget-amount').value;
    
    // Use current filter month/year for the budget
    const { month, year } = App.State.filter;
    
    // Validate budget data
    const validation = App.Validation.validateBudget({
      amount,
      category,
      month,
      year
    });
    
    // If validation fails, show errors and stop
    if (!validation.valid) {
      Object.keys(validation.errors).forEach(field => {
        App.View.showFormError(`budget-${field}`, validation.errors[field]);
      });
      return;
    }
    
    // Validate category (not part of validateBudget but should be checked)
    if (!category || !CATEGORIES.includes(category)) {
      App.View.showFormError('budget-category', 'Please select a valid category');
      return;
    }
    
    // Upsert budget
    App.Budgets.upsertBudget({
      category,
      amount: parseFloat(amount),
      month,
      year
    });
    
    // Reset form
    form.reset();
    
    // Re-render the view
    App.View.render();
  }

  /**
   * Handle filter control changes
   * @param {Event} event - Change event from filter controls
   */
  function handleFilterChange(event) {
    // Read filter values
    const month = parseInt(document.getElementById('filter-month').value, 10);
    const year = parseInt(document.getElementById('filter-year').value, 10);
    const category = document.getElementById('filter-category').value || null;
    
    // Update state filter
    App.State.filter.month = month;
    App.State.filter.year = year;
    App.State.filter.category = category;
    
    // Re-render the view
    App.View.render();
  }

  /**
   * Handle clear filters button click
   * Resets filter to current month/year and null category
   */
  function handleClearFilters() {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    
    // Reset filter state
    App.State.filter.month = currentMonth;
    App.State.filter.year = currentYear;
    App.State.filter.category = null;
    
    // Reset filter controls
    document.getElementById('filter-month').value = currentMonth;
    document.getElementById('filter-year').value = currentYear;
    document.getElementById('filter-category').value = '';
    
    // Re-render the view
    App.View.render();
  }

  /**
   * Handle cancel edit button click
   * Resets the form and exits edit mode
   */
  function handleCancelEdit() {
    const form = document.getElementById('expense-form');
    form.reset();
    document.getElementById('expense-edit-id').value = '';
    document.getElementById('expense-submit-btn').textContent = 'Add Expense';
    document.getElementById('expense-cancel-btn').hidden = true;
    App.View.clearFormErrors();
  }

  /**
   * Populate category dropdowns from CATEGORIES constant
   */
  function populateCategoryDropdowns() {
    // Populate expense form category dropdown
    const expenseCategorySelect = document.getElementById('expense-category');
    CATEGORIES.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      expenseCategorySelect.appendChild(option);
    });
    
    // Populate budget form category dropdown
    const budgetCategorySelect = document.getElementById('budget-category');
    CATEGORIES.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      budgetCategorySelect.appendChild(option);
    });
    
    // Populate filter category dropdown
    const filterCategorySelect = document.getElementById('filter-category');
    CATEGORIES.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      filterCategorySelect.appendChild(option);
    });
  }

  /**
   * Initialize the application
   * Load state, attach event listeners, populate dropdowns, and render initial view
   */
  function init() {
    // Load state from localStorage
    App.initState();
    
    // Populate category dropdowns
    populateCategoryDropdowns();
    
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('expense-date').value = today;
    
    // Set filter controls to current month/year
    const now = new Date();
    document.getElementById('filter-month').value = now.getMonth() + 1;
    document.getElementById('filter-year').value = now.getFullYear();
    
    // Attach event listeners
    
    // Expense form submit
    const expenseForm = document.getElementById('expense-form');
    expenseForm.addEventListener('submit', handleAddExpense);
    
    // Expense cancel button
    const expenseCancelBtn = document.getElementById('expense-cancel-btn');
    expenseCancelBtn.addEventListener('click', handleCancelEdit);
    
    // Budget form submit
    const budgetForm = document.getElementById('budget-form');
    budgetForm.addEventListener('submit', handleAddBudget);
    
    // Filter controls change
    const filterMonth = document.getElementById('filter-month');
    const filterYear = document.getElementById('filter-year');
    const filterCategory = document.getElementById('filter-category');
    
    filterMonth.addEventListener('change', handleFilterChange);
    filterYear.addEventListener('change', handleFilterChange);
    filterCategory.addEventListener('change', handleFilterChange);
    
    // Clear filters button
    const clearFiltersBtn = document.getElementById('clear-filters-btn');
    clearFiltersBtn.addEventListener('click', handleClearFilters);
    
    // Initial render
    App.View.render();
  }

  return {
    init,
    handleAddExpense,
    handleEditExpense,
    handleDeleteExpense,
    handleAddBudget,
    handleFilterChange,
    handleClearFilters
  };
})();

// ============================================================================
// Application Initialization
// ============================================================================

// Initialize the application when DOM is ready
document.addEventListener('DOMContentLoaded', App.Controller.init);
