from sqlalchemy import func
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from typing import Optional
from datetime import date
import models, schemas
from database import engine, SessionLocal

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Expense Tracker")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/", include_in_schema=False)
def home():
    return FileResponse("static/index.html")

# @app.get("/")
# def home():
#     return {"message": "Expense tracker is running. I really need to go back to the begining"}


@app.post("/expenses", response_model=schemas.ExpenseOut, status_code=201)
def create_expense(expense: schemas.ExpenseCreate, db: Session = Depends(get_db)):
    db_expense = models.Expense(**expense.model_dump())
    db.add(db_expense)
    db.commit()
    db.refresh(db_expense)
    return db_expense


def apply_filters(query, category: Optional[str], month: Optional[str]):
    if category:
        query = query.filter(models.Expense.category.ilike(category))

    if month:
        try:
            year, mon = map(int, month.split("-"))
            start = date(year, mon, 1)
            end = date(year + 1, 1, 1) if mon == 12 else date(year, mon + 1, 1)
        except ValueError:
            raise HTTPException(status_code=400, detail="month must be in YYYY-MM format")
        query = query.filter(models.Expense.date >= start, models.Expense.date < end)

    return query

@app.get("/expenses", response_model=list[schemas.ExpenseOut])
def list_expenses(
    category: Optional[str] = None,
    month: Optional[str] = None,    #format: YYYY-MM, e.g. 2026-11
    db: Session = Depends(get_db),
):
    query = apply_filters(db.query(models.Expense), category, month)
    return query.order_by(models.Expense.date.desc()).all()


@app.get("/summary/by-category")
def summary_by_category(
    category: Optional[str] = None,
    month: Optional[str] = None,
    db: Session = Depends(get_db),
):
    total =func.sum(models.Expense.amount)
    query = db.query(func.lower(models.Expense.category), total)
    query = apply_filters(query, category, month)
    rows = query.group_by(func.lower(models.Expense.category)).order_by(total.desc()).all()
    return [{"category": name.title(), "total": amount} for name, amount in rows]

def get_expense_or_404(expense_id: int, db: Session) -> models.Expense:
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense


@app.get("/expenses/{expense_id}", response_model=schemas.ExpenseOut)
def get_expense(expense_id: int, db: Session = Depends(get_db)):
    return get_expense_or_404(expense_id, db)


@app.put("/expenses/{expense_id}", response_model=schemas.ExpenseOut)
def update_expense(expense_id: int, updated: schemas.ExpenseCreate, db: Session = Depends(get_db)):
    expense = get_expense_or_404(expense_id, db)
    for field, value in updated.model_dump().items():
        setattr(expense, field, value)
    db.commit()
    db.refresh(expense)
    return expense


@app.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    expense = get_expense_or_404(expense_id, db)
    db.delete(expense)
    db.commit()