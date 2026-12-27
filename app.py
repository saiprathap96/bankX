import os
import secrets
import time
from decimal import Decimal
from html import escape

import bcrypt
import streamlit as st
from bson import ObjectId
from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument


st.set_page_config(page_title="BankX", page_icon="🏦", layout="wide")
load_dotenv()

st.markdown(
    """
    <style>
    :root {
        color-scheme: dark;
        --bankx-blue: #3b82f6;
        --bankx-muted: #94a3b8;
        --bankx-border: #334155;
        --bankx-panel: #111c30;
    }

    .stApp {
        color: #f8fafc;
        background: radial-gradient(circle at top right, #17366d, #080f20 60%);
    }
    [data-testid="stHeader"] { background: transparent; }
    [data-testid="stToolbar"] { visibility: hidden; }
    [data-testid="stMainBlockContainer"] {
        max-width: 1050px;
        padding-top: 2rem;
        padding-bottom: 3rem;
    }
    h1, h2, h3, h4, p, label, [data-testid="stMarkdownContainer"] {
        color: #f8fafc;
    }
    .brand-mark {
        color: #f8fafc;
        font-size: 2.8rem;
        font-weight: 800;
        letter-spacing: -0.12rem;
        line-height: 1;
        text-align: center;
    }
    .brand-mark span, .brand-inline span { color: #60a5fa; }
    .brand-kicker {
        color: var(--bankx-muted) !important;
        font-size: .78rem;
        letter-spacing: .14rem;
        margin: .65rem 0 1.7rem;
        text-align: center;
        text-transform: uppercase;
    }
    .st-key-auth_card {
        background: rgba(17, 28, 48, .94);
        border: 1px solid rgba(148, 163, 184, .24);
        border-radius: 24px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, .4);
        padding: 2rem;
    }
    .st-key-auth_card h2, .st-key-auth_card h3 { text-align: center; }
    .st-key-auth_card [data-testid="stCaptionContainer"] {
        color: var(--bankx-muted);
        text-align: center;
    }
    [data-testid="stTabs"] [role="tablist"] {
        border-bottom: 1px solid var(--bankx-border);
        gap: 1.25rem;
    }
    [data-testid="stTabs"] button[role="tab"] {
        color: #cbd5e1;
        font-weight: 600;
    }
    [data-testid="stTabs"] button[role="tab"][aria-selected="true"] {
        color: #93c5fd;
    }
    [data-testid="stTextInput"] input, [data-testid="stNumberInput"] input {
        background: #0b1120;
        border: 1px solid #475569;
        border-radius: 10px;
        color: #f8fafc;
    }
    [data-testid="stTextInput"] input:focus, [data-testid="stNumberInput"] input:focus {
        border-color: #60a5fa;
        box-shadow: 0 0 0 2px rgba(59, 130, 246, .25);
    }
    [data-testid="stTextInput"] label, [data-testid="stNumberInput"] label {
        color: #cbd5e1;
    }
    .stButton > button, [data-testid="stFormSubmitButton"] > button {
        background: linear-gradient(120deg, #2563eb, #3b82f6);
        border: 0;
        border-radius: 10px;
        color: white;
        font-weight: 700;
        min-height: 2.8rem;
        transition: filter .2s, transform .2s;
    }
    .stButton > button:hover, [data-testid="stFormSubmitButton"] > button:hover {
        border: 0;
        color: white;
        filter: brightness(1.12);
        transform: translateY(-1px);
    }
    .brand-inline {
        color: #f8fafc;
        font-size: 2rem;
        font-weight: 800;
        letter-spacing: -.08rem;
    }
    .brand-inline small {
        color: var(--bankx-muted);
        display: block;
        font-size: .72rem;
        font-weight: 400;
        letter-spacing: .04rem;
    }
    .dashboard-welcome { margin: 1.25rem 0 .4rem; }
    .dashboard-welcome h1 { margin-bottom: .2rem; }
    .dashboard-welcome p { color: var(--bankx-muted); margin-top: 0; }
    .balance-card {
        background: linear-gradient(120deg, #2563eb, #172554);
        border: 1px solid rgba(147, 197, 253, .28);
        border-radius: 24px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, .22);
        margin: 1.4rem 0 1.6rem;
        padding: 1.8rem 2rem;
    }
    .balance-card p { color: #dbeafe; margin: 0; }
    .balance-card h2 { font-size: 2.5rem; margin: .55rem 0; }
    .balance-card .account-number { color: #bfdbfe; font-size: .9rem; }
    [data-testid="stMetric"] {
        background: var(--bankx-panel);
        border: 1px solid var(--bankx-border);
        border-radius: 16px;
        padding: 1rem 1.2rem;
    }
    [data-testid="stMetricLabel"] { color: var(--bankx-muted); }
    [data-testid="stMetricValue"] { color: #f8fafc; }
    [data-testid="stDataFrame"] {
        background: var(--bankx-panel);
        border: 1px solid var(--bankx-border);
        border-radius: 12px;
    }
    [data-testid="stAlert"] { border-radius: 12px; }
    @media (max-width: 640px) {
        [data-testid="stMainBlockContainer"] {
            padding-left: 1rem;
            padding-right: 1rem;
        }
        .st-key-auth_card { padding: 1.25rem; }
        .balance-card h2 { font-size: 2rem; }
    }
    </style>
    """,
    unsafe_allow_html=True,
)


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
    left, card, right = st.columns([1, 1.25, 1])
    with card:
        with st.container(key="auth_card"):
            st.markdown(
                '<div class="brand-mark">Bank<span>X</span></div>'
                '<p class="brand-kicker">Digital Banking</p>',
                unsafe_allow_html=True,
            )
            st.subheader("Welcome Back")
            st.caption("Sign in to your digital bank account")
            tab_login, tab_register = st.tabs(["Login", "Register"])

            with tab_login:
                with st.form("login"):
                    email = st.text_input("Email Address", placeholder="Enter your email")
                    password = st.text_input(
                        "Password",
                        type="password",
                        placeholder="Enter your password",
                    )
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
                    name = st.text_input("Full name", placeholder="Enter your full name")
                    email = st.text_input(
                        "Email Address",
                        key="register_email",
                        placeholder="Enter your email",
                    )
                    phone = st.text_input("Phone", placeholder="10-digit phone number")
                    password = st.text_input(
                        "Password",
                        type="password",
                        placeholder="At least 8 characters",
                    )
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
            st.caption("BankX © 2026 · Digital Banking Project")
    st.stop()

user = st.session_state.user
header_brand, header_spacer, logout_col = st.columns([2, 5, 1])
with header_brand:
    st.markdown(
        '<div class="brand-inline">Bank<span>X</span>'
        '<small>Secure digital banking</small></div>',
        unsafe_allow_html=True,
    )
with logout_col:
    if st.button("Logout", use_container_width=True):
        st.session_state.user = None
        st.rerun()

customer, account = current_profile()
if not customer or not account:
    st.error("Customer profile or account not found")
    st.stop()

st.markdown(
    f'<div class="dashboard-welcome"><h1>Welcome, {escape(customer["name"])}</h1>'
    "<p>Manage your digital bank account</p></div>",
    unsafe_allow_html=True,
)

if user["role"] == "admin":
    st.subheader("Admin overview")
    col1, col2, col3 = st.columns(3)
    col1.metric("Users", db["users"].count_documents({}))
    col2.metric("Customers", db["customers"].count_documents({}))
    col3.metric("Accounts", db["accounts"].count_documents({}))
    users = list(db["users"].find({}, {"name": 1, "email": 1, "role": 1}).sort("created_at", -1).limit(50))
    st.dataframe(users, use_container_width=True, hide_index=True)

st.markdown(
    '<section class="balance-card"><p>Available Balance</p>'
    f'<h2>{format_currency(account["balance"])}</h2>'
    f'<p class="account-number">Account number · {escape(account["account_number"])}</p>'
    "</section>",
    unsafe_allow_html=True,
)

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
