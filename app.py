import os
import secrets
import time
from decimal import Decimal

import bcrypt
import streamlit as st
from bson import ObjectId
from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument


st.set_page_config(page_title="BankX", page_icon="🏦", layout="wide")
load_dotenv()


def get_secret(name):
    try:
        return st.secrets[name]
    except Exception:
        return os.getenv(name)


@st.cache_resource
def get_db():
    uri = get_secret("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI is missing")
    client = MongoClient(uri, serverSelectionTimeoutMS=15000)
    client.admin.command("ping")
    return client["bankx"]


def paise_to_rupees(paise):
    return Decimal(paise) / Decimal(100)


def rupees_to_paise(value):
    return int(Decimal(str(value)) * 100)


def find_user(email):
    return get_db()["users"].find_one({"email": email.strip().lower()})


def login(email, password):
    user = find_user(email)
    if not user or not bcrypt.checkpw(password.encode("utf-8"), user["password"].encode("utf-8")):
        return None
    return user


def register(name, email, password, phone):
    db = get_db()
    normalized_email = email.strip().lower()
    if db["users"].find_one({"email": normalized_email}) or db["customers"].find_one({"email": normalized_email}):
        raise ValueError("An account with this email already exists")

    account_number = "BANKX" + secrets.token_hex(8).upper()
    user = {
        "name": name.strip(),
        "email": normalized_email,
        "password": bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8"),
        "role": "customer",
        "created_at": time.time(),
        "updated_at": time.time(),
    }
    user_id = db["users"].insert_one(user).inserted_id
    customer_id = db["customers"].insert_one({
        "user_id": user_id,
        "name": name.strip(),
        "email": normalized_email,
        "phone": phone,
        "created_at": time.time(),
        "updated_at": time.time(),
    }).inserted_id
    db["accounts"].insert_one({
        "customer_id": customer_id,
        "account_number": account_number,
        "account_type": "Savings",
        "balance": 0,
        "status": "Active",
        "created_at": time.time(),
        "updated_at": time.time(),
    })
    return account_number


def current_profile():
    user = st.session_state.user
    db = get_db()
    customer = db["customers"].find_one({"user_id": ObjectId(str(user["_id"]))})
    account = db["accounts"].find_one({"customer_id": customer["_id"]}) if customer else None
    return customer, account


def add_transaction(account_id, transaction_type, amount, balance_after, description="", related_account=None):
    get_db()["transactions"].insert_one({
        "account_id": account_id,
        "transaction_type": transaction_type,
        "amount": amount,
        "balance_after": balance_after,
        "reference_number": "TXN" + secrets.token_hex(8).upper(),
        "description": description,
        "related_account": related_account,
        "created_at": time.time(),
        "updated_at": time.time(),
    })


def perform_transaction(account, kind, amount_paise, recipient_number=None):
    db = get_db()
    if account["status"] != "Active":
        raise ValueError("Account is inactive")
    if amount_paise < 1:
        raise ValueError("Amount must be at least one paisa")

    if kind == "Deposit":
        updated = db["accounts"].find_one_and_update(
            {"_id": account["_id"]},
            {"$inc": {"balance": amount_paise}, "$set": {"updated_at": time.time()}},
            return_document=ReturnDocument.AFTER,
        )
        add_transaction(account["_id"], "Deposit", amount_paise, updated["balance"], "Cash deposit")
    elif kind == "Withdrawal":
        if account["balance"] < amount_paise:
            raise ValueError("Insufficient balance")
        updated = db["accounts"].find_one_and_update(
            {"_id": account["_id"], "balance": {"$gte": amount_paise}},
            {"$inc": {"balance": -amount_paise}, "$set": {"updated_at": time.time()}},
            return_document=ReturnDocument.AFTER,
        )
        if not updated:
            raise ValueError("Insufficient balance")
        add_transaction(account["_id"], "Withdrawal", amount_paise, updated["balance"], "Cash withdrawal")
    else:
        recipient = db["accounts"].find_one({"account_number": recipient_number.strip().upper(), "status": "Active"})
        if not recipient:
            raise ValueError("Recipient account not found")
        if recipient["_id"] == account["_id"]:
            raise ValueError("Cannot transfer to the same account")
        if account["balance"] < amount_paise:
            raise ValueError("Insufficient balance")

        sender = db["accounts"].find_one_and_update(
            {"_id": account["_id"], "balance": {"$gte": amount_paise}},
            {"$inc": {"balance": -amount_paise}, "$set": {"updated_at": time.time()}},
            return_document=ReturnDocument.AFTER,
        )
        if not sender:
            raise ValueError("Insufficient balance")
        receiver = db["accounts"].find_one_and_update(
            {"_id": recipient["_id"]},
            {"$inc": {"balance": amount_paise}, "$set": {"updated_at": time.time()}},
            return_document=ReturnDocument.AFTER,
        )
        add_transaction(account["_id"], "Transfer Out", amount_paise, sender["balance"], "Bank transfer", recipient["account_number"])
        add_transaction(recipient["_id"], "Transfer In", amount_paise, receiver["balance"], "Bank transfer", account["account_number"])


def format_currency(paise):
    return f"₹{paise_to_rupees(paise):,.2f}"


try:
    db = get_db()
except Exception as exc:
    st.error(f"Database unavailable: {exc}")
    st.stop()

if "user" not in st.session_state:
    st.session_state.user = None

if st.session_state.user is None:
    st.title("🏦 BankX Digital Banking")
    tab_login, tab_register = st.tabs(["Login", "Register"])

    with tab_login:
        with st.form("login"):
            email = st.text_input("Email")
            password = st.text_input("Password", type="password")
            submitted = st.form_submit_button("Login", use_container_width=True)
        if submitted:
            user = login(email, password)
            if user:
                st.session_state.user = {
                    "_id": str(user["_id"]),
                    "name": user["name"],
                    "email": user["email"],
                    "role": user.get("role", "customer"),
                }
                st.rerun()
            else:
                st.error("Invalid email or password")

    with tab_register:
        with st.form("register"):
            name = st.text_input("Full name")
            email = st.text_input("Email", key="register_email")
            phone = st.text_input("Phone (10 digits)")
            password = st.text_input("Password (8+ characters)", type="password")
            submitted = st.form_submit_button("Create account", use_container_width=True)
        if submitted:
            if not name.strip() or "@" not in email or len(password) < 8 or not phone.isdigit() or len(phone) != 10:
                st.error("Enter a valid name, email, 10-digit phone, and 8-character password")
            else:
                try:
                    account_number = register(name, email, password, phone)
                    st.success(f"Registration successful. Your account number is {account_number}")
                except Exception as exc:
                    st.error(str(exc))
    st.stop()

user = st.session_state.user
st.sidebar.title("BankX")
st.sidebar.write(f"**{user['name']}**")
st.sidebar.caption(user["email"])
if st.sidebar.button("Logout", use_container_width=True):
    st.session_state.user = None
    st.rerun()

customer, account = current_profile()
if not customer or not account:
    st.error("Customer profile or account not found")
    st.stop()

st.title(f"Welcome, {customer['name']}")

if user["role"] == "admin":
    st.subheader("Admin overview")
    col1, col2, col3 = st.columns(3)
    col1.metric("Users", db["users"].count_documents({}))
    col2.metric("Customers", db["customers"].count_documents({}))
    col3.metric("Accounts", db["accounts"].count_documents({}))
    users = list(db["users"].find({}, {"name": 1, "email": 1, "role": 1}).sort("created_at", -1).limit(50))
    st.dataframe(users, use_container_width=True, hide_index=True)

balance_col, account_col = st.columns(2)
with balance_col:
    st.metric("Available balance", format_currency(account["balance"]))
with account_col:
    st.metric("Account number", account["account_number"])

tab_deposit, tab_withdraw, tab_transfer, tab_statement = st.tabs(
    ["Deposit", "Withdraw", "Transfer", "Statement"]
)

with tab_deposit:
    amount = st.number_input("Amount (₹)", min_value=0.01, step=100.0, key="deposit")
    if st.button("Deposit funds", use_container_width=True):
        try:
            perform_transaction(account, "Deposit", rupees_to_paise(amount))
            st.success("Deposit successful")
            st.rerun()
        except Exception as exc:
            st.error(str(exc))

with tab_withdraw:
    amount = st.number_input("Amount (₹)", min_value=0.01, step=100.0, key="withdraw")
    if st.button("Withdraw funds", use_container_width=True):
        try:
            perform_transaction(account, "Withdrawal", rupees_to_paise(amount))
            st.success("Withdrawal successful")
            st.rerun()
        except Exception as exc:
            st.error(str(exc))

with tab_transfer:
    recipient = st.text_input("Recipient account number")
    amount = st.number_input("Amount (₹)", min_value=0.01, step=100.0, key="transfer")
    if st.button("Transfer funds", use_container_width=True):
        if not recipient:
            st.error("Recipient account number is required")
        else:
            try:
                perform_transaction(account, "Transfer", rupees_to_paise(amount), recipient)
                st.success("Transfer successful")
                st.rerun()
            except Exception as exc:
                st.error(str(exc))

with tab_statement:
    transactions = list(db["transactions"].find({"account_id": account["_id"]}).sort("created_at", -1).limit(100))
    rows = [{
        "Reference": tx["reference_number"],
        "Type": tx["transaction_type"],
        "Amount": format_currency(tx["amount"]),
        "Balance": format_currency(tx["balance_after"]),
        "Description": tx.get("description", ""),
        "Related account": tx.get("related_account") or "",
    } for tx in transactions]
    st.dataframe(rows, use_container_width=True, hide_index=True)
