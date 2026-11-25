from __future__ import annotations

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.product import Product, ProductPrice
from app.schemas.product import ProductCreate, ProductPriceCreate, ProductUpdate


def _format_pack_size(value: float | Decimal | None, unit: str | None) -> str | None:
    if value is None or not unit:
        return None
    dec = Decimal(str(value))
    normalized = dec.normalize()
    val_str = format(normalized, "f")
    if "." in val_str:
        val_str = val_str.rstrip("0").rstrip(".")
    return f"{val_str} {unit}"


def calculate_gst_amount(base_price: Decimal, gst_rate: Decimal) -> Decimal:
    """Service-layer GST calculation using Decimal half-up rounding (paisa-safe)."""
    return (base_price * gst_rate / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def get_active_price(db: Session, product_id: str, as_of: date | None = None) -> ProductPrice | None:
    target_date = as_of or date.today()
    return (
        db.query(ProductPrice)
        .filter(
            ProductPrice.product_id == product_id,
            ProductPrice.is_active.is_(True),
            ProductPrice.effective_from <= target_date,
            or_(ProductPrice.effective_to.is_(None), ProductPrice.effective_to >= target_date),
        )
        .order_by(ProductPrice.effective_from.desc(), ProductPrice.created_at.desc())
        .first()
    )


def get_products(
    db: Session,
    search: str | None = None,
    category: str | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Product], int]:
    query = db.query(Product)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Product.name.ilike(term),
                Product.product_code.ilike(term),
                Product.hsn_code.ilike(term),
            )
        )
    if category:
        query = query.filter(Product.category == category)
    if is_active is not None:
        query = query.filter(Product.is_active == is_active)

    total = query.count()
    items = query.order_by(Product.created_at.desc()).offset(skip).limit(limit).all()
    return items, total


def get_product(db: Session, product_id: str) -> Product | None:
    return db.query(Product).filter(Product.id == product_id).first()


def create_product(db: Session, data: ProductCreate) -> Product:
    code = data.product_code.strip().upper()
    existing = db.query(Product).filter(Product.product_code == code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Product with code '{code}' already exists",
        )

    pack_size = _format_pack_size(data.pack_size_value, data.pack_size_unit)
    price_dec = Decimal(str(data.selling_price)).quantize(Decimal("0.01"))
    gst_dec = Decimal(str(data.gst_rate)).quantize(Decimal("0.01"))

    product = Product(
        id=str(uuid4()),
        product_code=code,
        name=data.name.strip(),
        description=data.description,
        category=data.category,
        pack_size=pack_size,
        pack_size_value=Decimal(str(data.pack_size_value)) if data.pack_size_value is not None else None,
        pack_size_unit=data.pack_size_unit,
        selling_price=price_dec,
        gst_rate=gst_dec,
        hsn_code=data.hsn_code,
        is_active=True,
    )
    db.add(product)
    db.flush()

    initial_price = ProductPrice(
        id=str(uuid4()),
        product_id=product.id,
        price=price_dec,
        effective_from=date.today(),
        is_active=True,
    )
    db.add(initial_price)
    db.commit()
    db.refresh(product)
    return product


def update_product(db: Session, product_id: str, data: ProductUpdate) -> Product:
    product = get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    old_price = product.selling_price
    update_data = data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if field == "selling_price" and value is not None:
            setattr(product, field, Decimal(str(value)).quantize(Decimal("0.01")))
        elif field == "gst_rate" and value is not None:
            setattr(product, field, Decimal(str(value)).quantize(Decimal("0.01")))
        elif field == "pack_size_value" and value is not None:
            setattr(product, field, Decimal(str(value)))
        else:
            setattr(product, field, value)

    product.pack_size = _format_pack_size(product.pack_size_value, product.pack_size_unit)

    if "selling_price" in update_data and product.selling_price != old_price:
        db.query(ProductPrice).filter(
            ProductPrice.product_id == product.id,
            ProductPrice.is_active.is_(True),
        ).update({"is_active": False, "effective_to": date.today()})
        db.add(
            ProductPrice(
                id=str(uuid4()),
                product_id=product.id,
                price=product.selling_price,
                effective_from=date.today(),
                is_active=True,
            )
        )

    db.commit()
    db.refresh(product)
    return product


def update_product_status(db: Session, product_id: str, is_active: bool) -> Product:
    product = get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    product.is_active = is_active
    db.commit()
    db.refresh(product)
    return product


def get_product_prices(db: Session, product_id: str) -> list[ProductPrice]:
    product = get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return (
        db.query(ProductPrice)
        .filter(ProductPrice.product_id == product_id)
        .order_by(ProductPrice.effective_from.desc(), ProductPrice.created_at.desc())
        .all()
    )


def create_product_price(db: Session, product_id: str, data: ProductPriceCreate) -> ProductPrice:
    product = get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    price_dec = Decimal(str(data.price)).quantize(Decimal("0.01"))
    db.query(ProductPrice).filter(
        ProductPrice.product_id == product_id,
        ProductPrice.is_active.is_(True),
    ).update({"is_active": False, "effective_to": data.effective_from})

    price_entry = ProductPrice(
        id=str(uuid4()),
        product_id=product_id,
        price=price_dec,
        effective_from=data.effective_from,
        effective_to=data.effective_to,
        is_active=True,
    )
    product.selling_price = price_dec
    db.add(price_entry)
    db.commit()
    db.refresh(price_entry)
    return price_entry
