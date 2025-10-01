from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from datetime import datetime, timezone, timedelta
import uuid
import bcrypt
import jwt
from typing import List, Optional, Dict, Any
import asyncio
from emergentintegrations.llm.chat import LlmChat, UserMessage

load_dotenv()

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB setup
client = AsyncIOMotorClient(os.environ.get('MONGO_URL'))
db = client.finance_app

# JWT Configuration
SECRET_KEY = "finance-app-secret-key-2025"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

security = HTTPBearer()

# Pydantic models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: str
    password_hash: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class UserCreate(BaseModel):
    username: str
    email: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class Category(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: str  # 'income' or 'expense'
    color: str

class Transaction(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    amount: float
    category_id: str
    category_name: str
    description: str
    date: str
    type: str  # 'income' or 'expense'
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TransactionCreate(BaseModel):
    amount: float
    category_id: str
    category_name: str
    description: str
    date: str
    type: str

class Budget(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    category_id: str
    category_name: str
    limit_amount: float
    period: str  # 'monthly' or 'weekly'
    current_spent: float = 0.0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class BudgetCreate(BaseModel):
    category_id: str
    category_name: str
    limit_amount: float
    period: str

class SavingsGoal(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    target_amount: float
    current_amount: float = 0.0
    deadline: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class SavingsGoalCreate(BaseModel):
    title: str
    target_amount: float
    deadline: str

class InsightRequest(BaseModel):
    period: str = "this_month"  # this_month, last_month, this_year

# Helper functions
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user_id
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Default categories
DEFAULT_CATEGORIES = [
    {"name": "Food & Dining", "type": "expense", "color": "#FF6B6B"},
    {"name": "Transportation", "type": "expense", "color": "#4ECDC4"},
    {"name": "Shopping", "type": "expense", "color": "#45B7D1"},
    {"name": "Entertainment", "type": "expense", "color": "#96CEB4"},
    {"name": "Bills & Utilities", "type": "expense", "color": "#FECA57"},
    {"name": "Healthcare", "type": "expense", "color": "#FF9FF3"},
    {"name": "Education", "type": "expense", "color": "#54A0FF"},
    {"name": "Salary", "type": "income", "color": "#5F27CD"},
    {"name": "Business", "type": "income", "color": "#00D2D3"},
    {"name": "Investment", "type": "income", "color": "#FF9F43"},
    {"name": "Other", "type": "expense", "color": "#DDA0DD"},
    {"name": "Other Income", "type": "income", "color": "#98D8C8"}
]

@app.on_event("startup")
async def startup_event():
    # Create default categories if they don't exist
    existing_categories = await db.categories.count_documents({})
    if existing_categories == 0:
        categories_to_insert = []
        for cat_data in DEFAULT_CATEGORIES:
            category = Category(**cat_data)
            categories_to_insert.append(category.dict())
        if categories_to_insert:
            await db.categories.insert_many(categories_to_insert)

# Authentication endpoints
@app.post("/api/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    existing_email = await db.users.find_one({"email": user_data.email})
    if existing_email:
        raise HTTPException(status_code=400, detail="Email already exists")
    
    # Hash password
    password_hash = bcrypt.hashpw(user_data.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    # Create user
    user = User(
        username=user_data.username,
        email=user_data.email,
        password_hash=password_hash
    )
    
    user_dict = user.dict()
    await db.users.insert_one(user_dict)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.id})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email
        }
    }

@app.post("/api/auth/login")
async def login(user_data: UserLogin):
    user = await db.users.find_one({"username": user_data.username})
    if not user or not bcrypt.checkpw(user_data.password.encode('utf-8'), user['password_hash'].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": user['id']})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user['id'],
            "username": user['username'],
            "email": user['email']
        }
    }

# Categories endpoints
@app.get("/api/categories")
async def get_categories():
    categories = await db.categories.find({}, {"_id": 0}).to_list(length=None)
    return categories

# Transactions endpoints
@app.post("/api/transactions")
async def create_transaction(transaction_data: TransactionCreate, user_id: str = Depends(verify_token)):
    transaction = Transaction(**transaction_data.dict(), user_id=user_id)
    transaction_dict = transaction.dict()
    await db.transactions.insert_one(transaction_dict)
    
    # Update budget if exists
    if transaction.type == "expense":
        budget = await db.budgets.find_one({"user_id": user_id, "category_id": transaction.category_id})
        if budget:
            await db.budgets.update_one(
                {"id": budget["id"]},
                {"$inc": {"current_spent": transaction.amount}}
            )
    
    return transaction

@app.get("/api/transactions")
async def get_transactions(user_id: str = Depends(verify_token)):
    transactions = await db.transactions.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(length=None)
    return transactions

@app.delete("/api/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, user_id: str = Depends(verify_token)):
    transaction = await db.transactions.find_one({"id": transaction_id, "user_id": user_id})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Update budget if exists
    if transaction["type"] == "expense":
        budget = await db.budgets.find_one({"user_id": user_id, "category_id": transaction["category_id"]})
        if budget:
            await db.budgets.update_one(
                {"id": budget["id"]},
                {"$inc": {"current_spent": -transaction["amount"]}}
            )
    
    await db.transactions.delete_one({"id": transaction_id, "user_id": user_id})
    return {"message": "Transaction deleted"}

# Budget endpoints
@app.post("/api/budgets")
async def create_budget(budget_data: BudgetCreate, user_id: str = Depends(verify_token)):
    budget = Budget(**budget_data.dict(), user_id=user_id)
    budget_dict = budget.dict()
    await db.budgets.insert_one(budget_dict)
    return budget

@app.get("/api/budgets")
async def get_budgets(user_id: str = Depends(verify_token)):
    budgets = await db.budgets.find({"user_id": user_id}, {"_id": 0}).to_list(length=None)
    return budgets

@app.delete("/api/budgets/{budget_id}")
async def delete_budget(budget_id: str, user_id: str = Depends(verify_token)):
    result = await db.budgets.delete_one({"id": budget_id, "user_id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Budget not found")
    return {"message": "Budget deleted"}

# Savings goals endpoints
@app.post("/api/savings-goals")
async def create_savings_goal(goal_data: SavingsGoalCreate, user_id: str = Depends(verify_token)):
    goal = SavingsGoal(**goal_data.dict(), user_id=user_id)
    goal_dict = goal.dict()
    await db.savings_goals.insert_one(goal_dict)
    return goal

@app.get("/api/savings-goals")
async def get_savings_goals(user_id: str = Depends(verify_token)):
    goals = await db.savings_goals.find({"user_id": user_id}, {"_id": 0}).to_list(length=None)
    return goals

@app.put("/api/savings-goals/{goal_id}/deposit")
async def deposit_to_goal(goal_id: str, amount: dict, user_id: str = Depends(verify_token)):
    goal = await db.savings_goals.find_one({"id": goal_id, "user_id": user_id})
    if not goal:
        raise HTTPException(status_code=404, detail="Savings goal not found")
    
    await db.savings_goals.update_one(
        {"id": goal_id, "user_id": user_id},
        {"$inc": {"current_amount": amount["amount"]}}
    )
    
    updated_goal = await db.savings_goals.find_one({"id": goal_id, "user_id": user_id}, {"_id": 0})
    return updated_goal

@app.delete("/api/savings-goals/{goal_id}")
async def delete_savings_goal(goal_id: str, user_id: str = Depends(verify_token)):
    result = await db.savings_goals.delete_one({"id": goal_id, "user_id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Savings goal not found")
    return {"message": "Savings goal deleted"}

# Analytics endpoints
@app.get("/api/analytics/summary")
async def get_analytics_summary(user_id: str = Depends(verify_token)):
    # Get current month data
    current_month = datetime.now().strftime("%Y-%m")
    
    # Get all transactions for current month
    transactions = await db.transactions.find({
        "user_id": user_id,
        "date": {"$regex": f"^{current_month}"}
    }, {"_id": 0}).to_list(length=None)
    
    # Calculate totals
    total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
    total_expenses = sum(t["amount"] for t in transactions if t["type"] == "expense")
    
    # Group by category
    category_expenses = {}
    category_income = {}
    
    for transaction in transactions:
        category = transaction["category_name"]
        amount = transaction["amount"]
        
        if transaction["type"] == "expense":
            category_expenses[category] = category_expenses.get(category, 0) + amount
        else:
            category_income[category] = category_income.get(category, 0) + amount
    
    # Get budget data
    budgets = await db.budgets.find({"user_id": user_id}, {"_id": 0}).to_list(length=None)
    
    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "net_amount": total_income - total_expenses,
        "category_expenses": category_expenses,
        "category_income": category_income,
        "budgets": budgets,
        "period": f"{current_month}"
    }

# AI Insights endpoint
@app.post("/api/insights")
async def get_ai_insights(request: InsightRequest, user_id: str = Depends(verify_token)):
    try:
        # Get transactions based on period
        if request.period == "this_month":
            current_month = datetime.now().strftime("%Y-%m")
            date_filter = {"$regex": f"^{current_month}"}
        elif request.period == "last_month":
            last_month = (datetime.now().replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
            date_filter = {"$regex": f"^{last_month}"}
        else:  # this_year
            current_year = datetime.now().strftime("%Y")
            date_filter = {"$regex": f"^{current_year}"}
        
        transactions = await db.transactions.find({
            "user_id": user_id,
            "date": date_filter
        }, {"_id": 0}).to_list(length=None)
        
        if not transactions:
            return {"insight": "No transactions found for the selected period. Start tracking your expenses to get personalized insights!"}
        
        # Prepare data for AI analysis
        total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
        total_expenses = sum(t["amount"] for t in transactions if t["type"] == "expense")
        
        category_expenses = {}
        for transaction in transactions:
            if transaction["type"] == "expense":
                category = transaction["category_name"]
                category_expenses[category] = category_expenses.get(category, 0) + transaction["amount"]
        
        # Sort categories by spending
        top_categories = sorted(category_expenses.items(), key=lambda x: x[1], reverse=True)[:5]
        
        # Get budgets for comparison
        budgets = await db.budgets.find({"user_id": user_id}, {"_id": 0}).to_list(length=None)
        budget_status = []
        for budget in budgets:
            percentage_used = (budget["current_spent"] / budget["limit_amount"]) * 100 if budget["limit_amount"] > 0 else 0
            budget_status.append({
                "category": budget["category_name"],
                "spent": budget["current_spent"],
                "limit": budget["limit_amount"],
                "percentage": percentage_used
            })
        
        # Prepare prompt for AI
        analysis_data = f"""
        Financial Analysis for {request.period}:
        - Total Income: ${total_income:.2f}
        - Total Expenses: ${total_expenses:.2f}
        - Net Amount: ${total_income - total_expenses:.2f}
        
        Top Spending Categories:
        {chr(10).join([f"- {cat}: ${amount:.2f}" for cat, amount in top_categories])}
        
        Budget Status:
        {chr(10).join([f"- {b['category']}: ${b['spent']:.2f}/${b['limit']:.2f} ({b['percentage']:.1f}%)" for b in budget_status])}
        """
        
        # Initialize LLM chat
        llm_key = os.environ.get('EMERGENT_LLM_KEY')
        if not llm_key:
            return {"insight": "AI insights are temporarily unavailable. Please check your configuration."}
        
        chat = LlmChat(
            api_key=llm_key,
            session_id=f"finance_insights_{user_id}",
            system_message="You are a financial advisor AI that provides helpful, actionable insights about spending patterns. Be concise, positive, and provide specific actionable recommendations."
        ).with_model("openai", "gpt-4o-mini")
        
        user_message = UserMessage(
            text=f"Please analyze this financial data and provide 2-3 key insights with actionable recommendations:\n\n{analysis_data}"
        )
        
        response = await chat.send_message(user_message)
        
        return {"insight": response}
        
    except Exception as e:
        return {"insight": f"Unable to generate insights at the moment. Please try again later. Error: {str(e)}"}

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)