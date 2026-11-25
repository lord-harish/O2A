"""
O2A Seed Data Script
Run from project root: python -m seed.seed_data
"""
from __future__ import annotations

import os
import sys
from datetime import date
from decimal import Decimal
from uuid import uuid4

# Ensure backend/ is on sys.path so `app.*` imports resolve from project root
BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.database import Base, SessionLocal, engine
from app.core.security import get_password_hash
from app.models.bom import BOM, BOMItem
from app.models.company_settings import CompanySettings
from app.models.customer import Customer
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product, ProductPrice
from app.models.raw_material import RawMaterial
from app.models.stock_movement import StockMovement
from app.models.supplier import Supplier
from app.models.user import Role, User, UserRole


def seed() -> None:
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        if db.query(Role).first():
            # Ensure Phase 2 seed data is present even on an existing Phase 1 database
            added_phase2 = False
            if not db.query(CompanySettings).first():
                db.add(
                    CompanySettings(
                        id=str(uuid4()),
                        company_name="O2A Foods Pvt. Ltd.",
                        company_address="Plot 14, SIDCO Food Industrial Park, Chennai, Tamil Nadu - 600098",
                        company_state="Tamil Nadu",
                        company_state_code="33",
                        company_gstin="33AABCO1234F1Z5",
                        invoice_prefix="INV",
                        financial_year="2026-27",
                    )
                )
                added_phase2 = True
            if not db.query(StockMovement).first():
                murukku = db.query(Product).filter(Product.product_code == "MUR-200").first()
                mixture = db.query(Product).filter(Product.product_code == "MIX-250").first()
                ribbon = db.query(Product).filter(Product.product_code == "RIB-200").first()
                for prod, qty, note in [
                    (murukku, Decimal("238.0000"), "Benchmark finished goods stock (50 opening + 188 production)"),
                    (mixture, Decimal("120.0000"), "Initial finished goods stock"),
                    (ribbon, Decimal("90.0000"), "Initial finished goods stock"),
                ]:
                    if prod:
                        db.add(
                            StockMovement(
                                id=str(uuid4()),
                                item_type="FINISHED_GOOD",
                                item_id=prod.id,
                                movement_type="OPENING_STOCK",
                                quantity=qty,
                                unit="packet",
                                source_type="SEED",
                                notes=note,
                            )
                        )
                        added_phase2 = True
            if added_phase2:
                db.commit()
                print("Applied Phase 2 seed additions (CompanySettings & initial Finished Goods stock).")
            else:
                print("Database already seeded. Skipping...")
            return

        print("Seeding O2A database...")

        # === ROLES ===
        roles_data = [
            {"name": "ADMIN", "description": "Full master data and operational access"},
            {"name": "SALESMAN", "description": "Sales operations access"},
            {"name": "PRODUCTION", "description": "Production and BOM access"},
            {"name": "ACCOUNTANT", "description": "Read-only financial and reporting access"},
            {"name": "OWNER", "description": "High-level executive read access"},
            {"name": "AUDITOR", "description": "Read-only audit and compliance access"},
        ]
        roles: dict[str, Role] = {}
        for rd in roles_data:
            role = Role(id=str(uuid4()), name=rd["name"], description=rd["description"])
            db.add(role)
            roles[rd["name"]] = role
        db.flush()
        print(f"  Created {len(roles)} roles")

        # === USERS ===
        password_hash = get_password_hash("password123")
        users_data = [
            {"name": "Admin User", "email": "admin@o2a.com", "phone": "9876543210", "role": "ADMIN"},
            {"name": "Sales User", "email": "sales@o2a.com", "phone": "9876543211", "role": "SALESMAN"},
            {"name": "Production User", "email": "production@o2a.com", "phone": "9876543212", "role": "PRODUCTION"},
            {"name": "Accountant User", "email": "accountant@o2a.com", "phone": "9876543213", "role": "ACCOUNTANT"},
            {"name": "Owner User", "email": "owner@o2a.com", "phone": "9876543214", "role": "OWNER"},
            {"name": "Auditor User", "email": "auditor@o2a.com", "phone": "9876543215", "role": "AUDITOR"},
        ]
        for ud in users_data:
            user = User(
                id=str(uuid4()),
                name=ud["name"],
                email=ud["email"],
                phone=ud["phone"],
                password_hash=password_hash,
                is_active=True,
            )
            db.add(user)
            db.flush()
            db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=roles[ud["role"]].id))
        db.flush()
        print(f"  Created {len(users_data)} users")

        # === CUSTOMERS ===
        customers_data = [
            {
                "customer_code": "CUS-001",
                "name": "Retailer A",
                "type": "RETAILER",
                "phone": "9444111001",
                "email": "retailera@example.com",
                "address": "123 Anna Nagar",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "pincode": "600001",
                "gstin": "33AABCU9603R1ZP",
            },
            {
                "customer_code": "CUS-002",
                "name": "Distributor B",
                "type": "DISTRIBUTOR",
                "phone": "9444111002",
                "email": "distributorb@example.com",
                "address": "456 MG Road",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560001",
                "gstin": "29AABCU9603R1ZP",
            },
            {
                "customer_code": "CUS-003",
                "name": "Retailer C",
                "type": "RETAILER",
                "phone": "9444111003",
                "email": "retailerc@example.com",
                "address": "789 RS Puram",
                "city": "Coimbatore",
                "state": "Tamil Nadu",
                "pincode": "641002",
                "gstin": None,
            },
            {
                "customer_code": "CUS-004",
                "name": "Distributor D",
                "type": "DISTRIBUTOR",
                "phone": "9444111004",
                "email": "distributord@example.com",
                "address": "321 Madurai Main Road",
                "city": "Madurai",
                "state": "Tamil Nadu",
                "pincode": "625001",
                "gstin": None,
            },
        ]
        for cd in customers_data:
            db.add(Customer(id=str(uuid4()), **cd))
        db.flush()
        print(f"  Created {len(customers_data)} customers")

        # === PRODUCTS ===
        products: dict[str, Product] = {}
        products_data = [
            {
                "product_code": "MUR-200",
                "name": "Murukku",
                "description": "Traditional South Indian crispy murukku",
                "category": "Snacks",
                "pack_size": "200 g",
                "pack_size_value": Decimal("200.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("50.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
            {
                "product_code": "MIX-250",
                "name": "Mixture",
                "description": "Savory South Indian snack mix",
                "category": "Snacks",
                "pack_size": "250 g",
                "pack_size_value": Decimal("250.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("60.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
            {
                "product_code": "RIB-200",
                "name": "Ribbon Pakoda",
                "description": "Crispy ribbon-shaped besan snack",
                "category": "Snacks",
                "pack_size": "200 g",
                "pack_size_value": Decimal("200.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("55.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
        ]
        for pd_item in products_data:
            product = Product(id=str(uuid4()), **pd_item)
            db.add(product)
            db.flush()
            products[pd_item["product_code"]] = product
            db.add(
                ProductPrice(
                    id=str(uuid4()),
                    product_id=product.id,
                    price=pd_item["selling_price"],
                    effective_from=date.today(),
                    is_active=True,
                )
            )
        db.flush()
        print(f"  Created {len(products_data)} products with active price records")

        # === RAW MATERIALS ===
        raw_materials: dict[str, RawMaterial] = {}
        rm_data = [
            {"material_code": "RM-001", "name": "Flour", "description": "Rice & gram flour base", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("50000.00")},
            {"material_code": "RM-002", "name": "Cooking Oil", "description": "Refined cooking oil", "category": "Oil", "base_unit": "ml", "reorder_level": Decimal("20000.00")},
            {"material_code": "RM-003", "name": "Salt and Spice Mix", "description": "Proprietary spice blend", "category": "Spice", "base_unit": "g", "reorder_level": Decimal("5000.00")},
            {"material_code": "RM-004", "name": "Besan (Gram Flour)", "description": "Ground chickpea flour", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("30000.00")},
            {"material_code": "RM-005", "name": "Rice Flour", "description": "Finely ground rice flour", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("40000.00")},
        ]
        for rmd in rm_data:
            rm = RawMaterial(id=str(uuid4()), **rmd)
            db.add(rm)
            raw_materials[rmd["material_code"]] = rm
        db.flush()
        print(f"  Created {len(rm_data)} raw materials")

        # === PACKAGING MATERIALS ===
        pkg_materials: dict[str, PackagingMaterial] = {}
        pkg_data = [
            {"material_code": "PKG-001", "name": "200 g Pouch", "description": "Laminated food-grade pouch for 200 g product", "base_unit": "piece", "reorder_level": Decimal("1000.00")},
            {"material_code": "PKG-002", "name": "250 g Pouch", "description": "Laminated food-grade pouch for 250 g product", "base_unit": "piece", "reorder_level": Decimal("1000.00")},
            {"material_code": "PKG-003", "name": "Carton", "description": "Master shipping carton (20 packets capacity)", "base_unit": "piece", "reorder_level": Decimal("200.00")},
            {"material_code": "PKG-004", "name": "Label", "description": "Batch & MRP label sticker", "base_unit": "piece", "reorder_level": Decimal("2000.00")},
        ]
        for pkgd in pkg_data:
            pkg = PackagingMaterial(id=str(uuid4()), **pkgd)
            db.add(pkg)
            pkg_materials[pkgd["material_code"]] = pkg
        db.flush()
        print(f"  Created {len(pkg_data)} packaging materials")

        # === SUPPLIERS ===
        suppliers_data = [
            {
                "supplier_code": "SUP-001",
                "name": "Flour Mill Supplies",
                "phone": "9444222001",
                "email": "flour@supplier.com",
                "address": "Industrial Area",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "pincode": "600032",
                "gstin": "33AADCF1234R1Z5",
            },
            {
                "supplier_code": "SUP-002",
                "name": "Oil Traders",
                "phone": "9444222002",
                "email": "oil@supplier.com",
                "address": "Commercial Street",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560002",
                "gstin": "29AADCF1234R1Z5",
            },
            {
                "supplier_code": "SUP-003",
                "name": "Packaging Solutions",
                "phone": "9444222003",
                "email": "pack@supplier.com",
                "address": "SIDCO Industrial Estate",
                "city": "Coimbatore",
                "state": "Tamil Nadu",
                "pincode": "641003",
                "gstin": "33AADCF5678R1Z5",
            },
        ]
        for sd in suppliers_data:
            db.add(Supplier(id=str(uuid4()), **sd))
        db.flush()
        print(f"  Created {len(suppliers_data)} suppliers")

        # === BOM (Murukku 200 g - Benchmark) ===
        murukku = products["MUR-200"]
        bom = BOM(
            id=str(uuid4()),
            bom_code="BOM-MUR-200-V1",
            product_id=murukku.id,
            batch_size=Decimal("51.20"),
            batch_unit="kg",
            expected_output=Decimal("200.00"),
            output_unit="packet",
            version=1,
            is_active=True,
        )
        db.add(bom)
        db.flush()

        bom_items_data = [
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-001"].id, "quantity": Decimal("40.0000"), "unit": "kg"},
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-002"].id, "quantity": Decimal("10.0000"), "unit": "L"},
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-003"].id, "quantity": Decimal("1.2000"), "unit": "kg"},
            {"material_type": "PACKAGING", "material_id": pkg_materials["PKG-001"].id, "quantity": Decimal("200.0000"), "unit": "piece"},
            {"material_type": "PACKAGING", "material_id": pkg_materials["PKG-003"].id, "quantity": Decimal("10.0000"), "unit": "piece"},
        ]
        for bid in bom_items_data:
            db.add(BOMItem(id=str(uuid4()), bom_id=bom.id, **bid))
        db.flush()
        print(f"  Created benchmark BOM for Murukku 200 g with {len(bom_items_data)} items")

        # === COMPANY GST SETTINGS ===
        if not db.query(CompanySettings).first():
            db.add(
                CompanySettings(
                    id=str(uuid4()),
                    company_name="O2A Foods Pvt. Ltd.",
                    company_address="Plot 14, SIDCO Food Industrial Park, Chennai, Tamil Nadu - 600098",
                    company_state="Tamil Nadu",
                    company_state_code="33",
                    company_gstin="33AABCO1234F1Z5",
                    invoice_prefix="INV",
                    financial_year="2026-27",
                )
            )
            print("  Created company GST configuration (Tamil Nadu)")

        # === INITIAL FINISHED GOODS STOCK LEDGER (Benchmark: 238 packets Murukku 200 g) ===
        if not db.query(StockMovement).first():
            stock_seed = [
                (products["MUR-200"].id, Decimal("238.0000"), "packet", "Benchmark finished goods stock (50 opening + 188 production)"),
                (products["MIX-250"].id, Decimal("120.0000"), "packet", "Initial finished goods stock"),
                (products["RIB-200"].id, Decimal("90.0000"), "packet", "Initial finished goods stock"),
            ]
            for pid, qty, unit, note in stock_seed:
                db.add(
                    StockMovement(
                        id=str(uuid4()),
                        item_type="FINISHED_GOOD",
                        item_id=pid,
                        movement_type="OPENING_STOCK",
                        quantity=qty,
                        unit=unit,
                        source_type="SEED",
                        notes=note,
                    )
                )
            print("  Seeded finished goods stock movements (Murukku 200 g = 238 packets)")

        db.commit()
        print("\nDatabase seeded successfully!")
        print("\nTest Credentials:")
        print("  Admin:      admin@o2a.com / password123")
        print("  Salesman:   sales@o2a.com / password123")
        print("  Production: production@o2a.com / password123")
        print("  Accountant: accountant@o2a.com / password123")
        print("  Owner:      owner@o2a.com / password123")
        print("  Auditor:    auditor@o2a.com / password123")
    except Exception as exc:
        db.rollback()
        print(f"\nSeeding failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
