# 📊 QueryMate AI: Natural Language Business Intelligence System

An end-to-end Data Analytics project built on the **Olist Brazilian E-Commerce Dataset** that combines business analytics, machine learning forecasting, SQL, and Generative AI into a single business intelligence solution.

The project analyzes over **100K+ e-commerce orders**, predicts future revenue using Machine Learning, and allows users to ask business questions in natural language through **QueryMate AI**, which automatically converts English questions into SQL queries.

---

# 🚀 Features

### 📈 Business Analytics

- Revenue Analysis
- Monthly Revenue Trend
- Order Trend Analysis
- Customer Analysis
- Average Order Value
- Top Categories by Revenue
- Top Products by Revenue
- Seller Performance Analysis

---

### 👥 Customer Analytics

- RFM (Recency, Frequency, Monetary) Analysis
- Customer Segmentation
- High Value Customer Identification

---

### 🤖 Machine Learning

Built multiple forecasting models for monthly revenue prediction.

Models used:

- Linear Regression
- Decision Tree Regressor
- Random Forest Regressor

Final Model:

- Random Forest Regressor

Performance:

- **MAE:** ~6,569
- **R² Score:** ~0.59

---

### 🗄 SQLite Data Warehouse

Created a lightweight analytical database by integrating multiple Olist tables including:

- Orders
- Customers
- Order Items
- Products
- Sales

Used SQL for business reporting and analytical queries.

---

### 🤖 QueryMate AI

A Natural Language Business Intelligence Assistant built using:

- LangChain
- Google Gemini
- SQLite

Users can simply ask questions like:

> "What is the total revenue?"

or

> "Show the top 5 categories by revenue."

QueryMate automatically:

1. Understands the question
2. Generates SQL
3. Executes SQL on SQLite
4. Returns the results
5. Generates business insights using Gemini

---

# 🛠 Tech Stack

- Python
- Pandas
- NumPy
- Matplotlib
- Scikit-learn
- SQLite
- LangChain
- Google Gemini API
- Jupyter Notebook

---

# 📂 Project Structure

```
Sales-Analytics-QueryMate/

│
├── data/
│   ├── raw/
│   └── processed/
│
├── notebooks/
│   ├── 01_EDA.ipynb
│   └── 02_QueryMate.ipynb
│
├── sales_analytics.db
├── requirements.txt
├── .gitignore
└── README.md
```

---

# 📊 Business Questions Answered

- What is the total revenue?
- Which product categories generate the highest revenue?
- Which sellers generate the highest sales?
- How has revenue changed over time?
- Which customers are the most valuable?
- What is the average order value?
- How can customers be segmented using RFM analysis?

---

# 🤖 QueryMate Workflow

```
User Question
      │
      ▼
Gemini (LangChain)
      │
      ▼
Generate SQL
      │
      ▼
SQLite Database
      │
      ▼
Execute Query
      │
      ▼
Return Data
      │
      ▼
AI Business Insight
```
## 🏗️ System Architecture

```mermaid
flowchart TD

A["👤 User Question"] --> B["🤖 QueryMate AI<br/>(LangChain + Gemini)"]

B --> C["📝 SQL Generation"]

C --> D["🗄️ SQLite Database"]

D --> E["📊 Query Result"]

E --> F["💡 AI Business Insight"]

F --> G["✅ Final Answer"]
```
## 🏗️ System Architecture

```text
                    ┌─────────────────────────────┐
                    │        User Question        │
                    │ "Top 5 categories by sales" │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │      QueryMate AI Agent     │
                    │   (LangChain + Gemini API)  │
                    └──────────────┬──────────────┘
                                   │
                     Generates Optimized SQL
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │      SQLite Database        │
                    │     sales_analytics.db      │
                    └──────────────┬──────────────┘
                                   │
                           Execute SQL Query
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │     Query Result (Pandas)   │
                    └──────────────┬──────────────┘
                                   │
                      Business Insight Generation
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │      AI Business Insight    │
                    │ + Tabular Query Result      │
                    └─────────────────────────────┘
```
---

# 📈 Machine Learning Workflow

- Data Cleaning
- Feature Engineering
- Monthly Aggregation
- Feature Creation
- Model Training
- Model Evaluation
- Revenue Forecasting

---

# 📦 Installation

Clone the repository

```bash
git clone https://github.com/yourusername/Sales-Analytics-QueryMate.git
```

Install dependencies

```bash
pip install -r requirements.txt
```

Create a `.env` file

```env
GOOGLE_API_KEY=YOUR_API_KEY
```

Run:

- `01_EDA.ipynb`
- `02_QueryMate.ipynb`

---

# 📌 Key Learnings

- End-to-end Data Analytics workflow
- Business KPI analysis
- Machine Learning forecasting
- Customer RFM segmentation
- SQLite database design
- SQL analytics
- LangChain integration
- Natural Language to SQL generation
- AI-powered business intelligence

---

# 🔮 Future Improvements

- Interactive Streamlit Dashboard
- Power BI Dashboard
- Better Forecasting Models (XGBoost / Prophet)
- Query Memory
- Conversation History
- Voice-based Query Assistant

---

# 👨‍💻 Author

**Siddharth Sharma**

Final Year B.Tech (Computer Science - AI)

Aspiring Data Analyst | Data Scientist | Machine Learning Engineer