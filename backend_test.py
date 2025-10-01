#!/usr/bin/env python3
"""
Comprehensive Backend Testing for Finance Management App
Tests all backend APIs including authentication, transactions, budgets, savings goals, analytics, and AI insights.
"""

import requests
import json
import time
from datetime import datetime, timedelta
import uuid

# Configuration
BASE_URL = "https://moneywizard.preview.emergentagent.com/api"
TEST_USER_DATA = {
    "username": "sarah_johnson",
    "email": "sarah.johnson@email.com", 
    "password": "SecurePass123!"
}

class FinanceAppTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.token = None
        self.user_id = None
        self.test_results = []
        self.categories = []
        self.created_transactions = []
        self.created_budgets = []
        self.created_goals = []
        
    def log_result(self, test_name, success, message, response_code=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        result = {
            "test": test_name,
            "status": status,
            "message": message,
            "response_code": response_code,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        print(f"{status} {test_name}: {message}")
        if response_code:
            print(f"    Response Code: {response_code}")
        
    def make_request(self, method, endpoint, data=None, headers=None):
        """Make HTTP request with error handling"""
        url = f"{self.base_url}{endpoint}"
        default_headers = {"Content-Type": "application/json"}
        
        if headers:
            default_headers.update(headers)
            
        if self.token and "Authorization" not in default_headers:
            default_headers["Authorization"] = f"Bearer {self.token}"
            
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=default_headers, timeout=30)
            elif method.upper() == "POST":
                response = requests.post(url, json=data, headers=default_headers, timeout=30)
            elif method.upper() == "PUT":
                response = requests.put(url, json=data, headers=default_headers, timeout=30)
            elif method.upper() == "DELETE":
                response = requests.delete(url, headers=default_headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            return response
        except requests.exceptions.RequestException as e:
            print(f"Request failed: {e}")
            return None
    
    def test_health_check(self):
        """Test health endpoint"""
        response = self.make_request("GET", "/health")
        if response and response.status_code == 200:
            data = response.json()
            if "status" in data and data["status"] == "healthy":
                self.log_result("Health Check", True, "Backend is healthy", response.status_code)
                return True
            else:
                self.log_result("Health Check", False, f"Unexpected response: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Health Check", False, f"Health check failed", code)
        return False
    
    def test_user_registration(self):
        """Test user registration"""
        response = self.make_request("POST", "/auth/register", TEST_USER_DATA)
        
        if response and response.status_code == 200:
            data = response.json()
            if "access_token" in data and "user" in data:
                self.token = data["access_token"]
                self.user_id = data["user"]["id"]
                self.log_result("User Registration", True, f"User registered successfully: {data['user']['username']}", response.status_code)
                return True
            else:
                self.log_result("User Registration", False, f"Missing required fields in response: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            message = response.json().get("detail", "Registration failed") if response else "No response"
            self.log_result("User Registration", False, message, code)
        return False
    
    def test_user_login(self):
        """Test user login"""
        login_data = {
            "username": TEST_USER_DATA["username"],
            "password": TEST_USER_DATA["password"]
        }
        
        response = self.make_request("POST", "/auth/login", login_data)
        
        if response and response.status_code == 200:
            data = response.json()
            if "access_token" in data and "user" in data:
                # Update token for subsequent requests
                self.token = data["access_token"]
                self.user_id = data["user"]["id"]
                self.log_result("User Login", True, f"Login successful for user: {data['user']['username']}", response.status_code)
                return True
            else:
                self.log_result("User Login", False, f"Missing required fields in response: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            message = response.json().get("detail", "Login failed") if response else "No response"
            self.log_result("User Login", False, message, code)
        return False
    
    def test_get_categories(self):
        """Test getting categories"""
        response = self.make_request("GET", "/categories")
        
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list) and len(data) > 0:
                self.categories = data
                category_names = [cat["name"] for cat in data[:3]]
                self.log_result("Get Categories", True, f"Retrieved {len(data)} categories: {', '.join(category_names)}...", response.status_code)
                return True
            else:
                self.log_result("Get Categories", False, f"No categories found or invalid format: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Get Categories", False, "Failed to retrieve categories", code)
        return False
    
    def test_create_transaction(self):
        """Test creating transactions"""
        if not self.categories:
            self.log_result("Create Transaction", False, "No categories available for testing")
            return False
            
        # Test expense transaction
        expense_category = next((cat for cat in self.categories if cat["type"] == "expense"), None)
        if expense_category:
            transaction_data = {
                "amount": 85.50,
                "category_id": expense_category["id"],
                "category_name": expense_category["name"],
                "description": "Grocery shopping at Whole Foods",
                "date": datetime.now().strftime("%Y-%m-%d"),
                "type": "expense"
            }
            
            response = self.make_request("POST", "/transactions", transaction_data)
            
            if response and response.status_code == 200:
                data = response.json()
                if "id" in data and data["type"] == "expense":
                    self.created_transactions.append(data)
                    self.log_result("Create Expense Transaction", True, f"Created expense: ${data['amount']} for {data['category_name']}", response.status_code)
                else:
                    self.log_result("Create Expense Transaction", False, f"Invalid transaction data: {data}", response.status_code)
                    return False
            else:
                code = response.status_code if response else "No Response"
                self.log_result("Create Expense Transaction", False, "Failed to create expense transaction", code)
                return False
        
        # Test income transaction
        income_category = next((cat for cat in self.categories if cat["type"] == "income"), None)
        if income_category:
            transaction_data = {
                "amount": 3500.00,
                "category_id": income_category["id"],
                "category_name": income_category["name"],
                "description": "Monthly salary payment",
                "date": datetime.now().strftime("%Y-%m-%d"),
                "type": "income"
            }
            
            response = self.make_request("POST", "/transactions", transaction_data)
            
            if response and response.status_code == 200:
                data = response.json()
                if "id" in data and data["type"] == "income":
                    self.created_transactions.append(data)
                    self.log_result("Create Income Transaction", True, f"Created income: ${data['amount']} for {data['category_name']}", response.status_code)
                    return True
                else:
                    self.log_result("Create Income Transaction", False, f"Invalid transaction data: {data}", response.status_code)
            else:
                code = response.status_code if response else "No Response"
                self.log_result("Create Income Transaction", False, "Failed to create income transaction", code)
        
        return False
    
    def test_get_transactions(self):
        """Test retrieving transactions"""
        response = self.make_request("GET", "/transactions")
        
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                self.log_result("Get Transactions", True, f"Retrieved {len(data)} transactions", response.status_code)
                return True
            else:
                self.log_result("Get Transactions", False, f"Invalid transactions format: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Get Transactions", False, "Failed to retrieve transactions", code)
        return False
    
    def test_create_budget(self):
        """Test creating budgets"""
        if not self.categories:
            self.log_result("Create Budget", False, "No categories available for testing")
            return False
            
        expense_category = next((cat for cat in self.categories if cat["type"] == "expense"), None)
        if expense_category:
            budget_data = {
                "category_id": expense_category["id"],
                "category_name": expense_category["name"],
                "limit_amount": 500.00,
                "period": "monthly"
            }
            
            response = self.make_request("POST", "/budgets", budget_data)
            
            if response and response.status_code == 200:
                data = response.json()
                if "id" in data and "limit_amount" in data:
                    self.created_budgets.append(data)
                    self.log_result("Create Budget", True, f"Created budget: ${data['limit_amount']} for {data['category_name']}", response.status_code)
                    return True
                else:
                    self.log_result("Create Budget", False, f"Invalid budget data: {data}", response.status_code)
            else:
                code = response.status_code if response else "No Response"
                self.log_result("Create Budget", False, "Failed to create budget", code)
        return False
    
    def test_get_budgets(self):
        """Test retrieving budgets"""
        response = self.make_request("GET", "/budgets")
        
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                self.log_result("Get Budgets", True, f"Retrieved {len(data)} budgets", response.status_code)
                return True
            else:
                self.log_result("Get Budgets", False, f"Invalid budgets format: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Get Budgets", False, "Failed to retrieve budgets", code)
        return False
    
    def test_create_savings_goal(self):
        """Test creating savings goals"""
        goal_data = {
            "title": "Emergency Fund",
            "target_amount": 10000.00,
            "deadline": (datetime.now() + timedelta(days=365)).strftime("%Y-%m-%d")
        }
        
        response = self.make_request("POST", "/savings-goals", goal_data)
        
        if response and response.status_code == 200:
            data = response.json()
            if "id" in data and "target_amount" in data:
                self.created_goals.append(data)
                self.log_result("Create Savings Goal", True, f"Created goal: {data['title']} - ${data['target_amount']}", response.status_code)
                return True
            else:
                self.log_result("Create Savings Goal", False, f"Invalid goal data: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Create Savings Goal", False, "Failed to create savings goal", code)
        return False
    
    def test_deposit_to_goal(self):
        """Test depositing to savings goal"""
        if not self.created_goals:
            self.log_result("Deposit to Goal", False, "No savings goals available for testing")
            return False
            
        goal = self.created_goals[0]
        deposit_data = {"amount": 500.00}
        
        response = self.make_request("PUT", f"/savings-goals/{goal['id']}/deposit", deposit_data)
        
        if response and response.status_code == 200:
            data = response.json()
            if "current_amount" in data and data["current_amount"] >= 500.00:
                self.log_result("Deposit to Goal", True, f"Deposited $500 to {data['title']}, current: ${data['current_amount']}", response.status_code)
                return True
            else:
                self.log_result("Deposit to Goal", False, f"Invalid deposit response: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Deposit to Goal", False, "Failed to deposit to savings goal", code)
        return False
    
    def test_get_savings_goals(self):
        """Test retrieving savings goals"""
        response = self.make_request("GET", "/savings-goals")
        
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                self.log_result("Get Savings Goals", True, f"Retrieved {len(data)} savings goals", response.status_code)
                return True
            else:
                self.log_result("Get Savings Goals", False, f"Invalid goals format: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Get Savings Goals", False, "Failed to retrieve savings goals", code)
        return False
    
    def test_analytics_summary(self):
        """Test analytics summary"""
        response = self.make_request("GET", "/analytics/summary")
        
        if response and response.status_code == 200:
            data = response.json()
            required_fields = ["total_income", "total_expenses", "net_amount", "category_expenses", "category_income"]
            
            if all(field in data for field in required_fields):
                self.log_result("Analytics Summary", True, f"Analytics: Income ${data['total_income']}, Expenses ${data['total_expenses']}, Net ${data['net_amount']}", response.status_code)
                return True
            else:
                missing = [f for f in required_fields if f not in data]
                self.log_result("Analytics Summary", False, f"Missing fields in analytics: {missing}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Analytics Summary", False, "Failed to retrieve analytics summary", code)
        return False
    
    def test_ai_insights(self):
        """Test AI insights endpoint"""
        insight_data = {"period": "this_month"}
        
        response = self.make_request("POST", "/insights", insight_data)
        
        if response and response.status_code == 200:
            data = response.json()
            if "insight" in data and data["insight"]:
                insight_preview = data["insight"][:100] + "..." if len(data["insight"]) > 100 else data["insight"]
                self.log_result("AI Insights", True, f"Generated insight: {insight_preview}", response.status_code)
                return True
            else:
                self.log_result("AI Insights", False, f"No insight generated: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("AI Insights", False, "Failed to generate AI insights", code)
        return False
    
    def test_delete_transaction(self):
        """Test deleting a transaction"""
        if not self.created_transactions:
            self.log_result("Delete Transaction", False, "No transactions available for deletion testing")
            return False
            
        transaction = self.created_transactions[0]
        response = self.make_request("DELETE", f"/transactions/{transaction['id']}")
        
        if response and response.status_code == 200:
            data = response.json()
            if "message" in data:
                self.log_result("Delete Transaction", True, f"Deleted transaction: {transaction['description']}", response.status_code)
                return True
            else:
                self.log_result("Delete Transaction", False, f"Unexpected delete response: {data}", response.status_code)
        else:
            code = response.status_code if response else "No Response"
            self.log_result("Delete Transaction", False, "Failed to delete transaction", code)
        return False
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Finance App Backend Testing...")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test sequence
        tests = [
            ("Health Check", self.test_health_check),
            ("User Registration", self.test_user_registration),
            ("User Login", self.test_user_login),
            ("Get Categories", self.test_get_categories),
            ("Create Transaction", self.test_create_transaction),
            ("Get Transactions", self.test_get_transactions),
            ("Create Budget", self.test_create_budget),
            ("Get Budgets", self.test_get_budgets),
            ("Create Savings Goal", self.test_create_savings_goal),
            ("Deposit to Goal", self.test_deposit_to_goal),
            ("Get Savings Goals", self.test_get_savings_goals),
            ("Analytics Summary", self.test_analytics_summary),
            ("AI Insights", self.test_ai_insights),
            ("Delete Transaction", self.test_delete_transaction)
        ]
        
        passed = 0
        failed = 0
        
        for test_name, test_func in tests:
            try:
                if test_func():
                    passed += 1
                else:
                    failed += 1
            except Exception as e:
                self.log_result(test_name, False, f"Test error: {str(e)}")
                failed += 1
            
            # Small delay between tests
            time.sleep(0.5)
        
        print("\n" + "=" * 60)
        print(f"📊 TEST SUMMARY")
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        print(f"📈 Success Rate: {(passed/(passed+failed)*100):.1f}%")
        
        if failed > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if "❌ FAIL" in result["status"]:
                    print(f"  - {result['test']}: {result['message']}")
        
        return passed, failed

def main():
    """Main test execution"""
    tester = FinanceAppTester()
    passed, failed = tester.run_all_tests()
    
    # Return exit code based on results
    return 0 if failed == 0 else 1

if __name__ == "__main__":
    exit(main())