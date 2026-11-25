from __future__ import annotations

from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.schemas.customer import CustomerCreate, CustomerUpdate


def get_customers(
    db: Session,
    search: str | None = None,
    customer_type: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Customer], int]:
    query = db.query(Customer)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Customer.name.ilike(term),
                Customer.customer_code.ilike(term),
                Customer.phone.ilike(term),
                Customer.city.ilike(term),
            )
        )
    if customer_type:
        query = query.filter(Customer.type == customer_type)
    if is_active is not None:
        query = query.filter(Customer.is_active == is_active)

    total = query.count()
    items = query.order_by(Customer.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_customer(db: Session, customer_id: str) -> Customer | None:
    return db.query(Customer).filter(Customer.id == customer_id).first()


def create_customer(db: Session, data: CustomerCreate) -> Customer:
    code = data.customer_code.strip().upper()
    existing = db.query(Customer).filter(Customer.customer_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Customer with code '{code}' already exists",
        )

    dup_name = (
        db.query(Customer)
        .filter(
            Customer.name.ilike(data.name.strip()),
            Customer.city == (data.city.strip() if data.city else None),
            Customer.is_active.is_(True),
        )
        .first()
    )
    if dup_name:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Active customer '{data.name}' already exists in this city",
        )

    customer = Customer(
        id=str(uuid4()),
        customer_code=code,
        name=data.name.strip(),
        type=data.type,
        phone=data.phone,
        email=data.email,
        address=data.address,
        city=data.city.strip() if data.city else None,
        state=data.state,
        pincode=data.pincode,
        gstin=data.gstin.upper() if data.gstin else None,
        is_active=True,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


def update_customer(db: Session, customer_id: str, data: CustomerUpdate) -> Customer:
    customer = get_customer(db, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    update_data = data.model_dump(exclude_unset=True)
    if "gstin" in update_data and update_data["gstin"]:
        update_data["gstin"] = update_data["gstin"].upper()
    if "city" in update_data and update_data["city"]:
        update_data["city"] = update_data["city"].strip()

    for field, value in update_data.items():
        setattr(customer, field, value)

    db.commit()
    db.refresh(customer)
    return customer


def update_customer_status(db: Session, customer_id: str, is_active: bool) -> Customer:
    customer = get_customer(db, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    customer.is_active = is_active
    db.commit()
    db.refresh(customer)
    return customer
