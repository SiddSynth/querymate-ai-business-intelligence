# 🚀 QueryMate AI: Natural Language Business Intelligence System

An end-to-end AI-powered Business Intelligence project built on the **Olist Brazilian E-Commerce Dataset**. The system combines **Data Analytics, Machine Learning, SQL, and Google Gemini AI** to analyze business data and answer natural language business questions using automatically generated SQL queries.

---

## 📌 Project Overview

QueryMate AI allows users to ask business questions in plain English, such as:

> *"What is the total sales revenue?"*

The system automatically:

- Converts natural language into SQL using **Google Gemini**
- Executes the SQL on a SQLite database
- Returns the business results
- Generates an AI-powered business insight

The project also includes exploratory data analysis, customer segmentation using RFM Analysis, and monthly sales forecasting.

---

# 📊 Features

- 📈 Exploratory Data Analysis (EDA)
- 👥 Customer Segmentation using RFM Analysis
- 🤖 Monthly Revenue Forecasting using Random Forest
- 💬 Natural Language to SQL using Google Gemini
- 🗄 SQLite Business Database
- 🧠 AI-generated Business Insights
- 📉 Data Visualization with Matplotlib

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
│   ├── 02_RFM.ipynb
│   ├── 03_Forecasting.ipynb
│   └── 04_QueryMate.ipynb
│
├── images/
├── requirements.txt
├── README.md
└── .gitignore
```

---

# 📷 Project Screenshots

## AI-Powered QueryMate

![QueryMate](images/querymate_demo.png)

---

## Monthly Revenue Forecasting

![Forecasting](images/actual_vs_predicted.png)

---

## Feature Importance

![Feature Importance](images/feature_importance.png)

---

## Customer Segmentation

![Customer Segments](images/customer_segments.png)

---

## Top Revenue Categories

![Top Categories](images/top_categories.png)

---

## Top Product Categories

![Top Categories](images/top_categories.png)

---

# 📈 Machine Learning

Model Used:

- Random Forest Regressor

Features:

- Lag Features
- Rolling Mean
- Purchase Month
- Purchase Year
- Quarter
- Average Order Value

Target:

- Monthly Revenue Forecasting

---

# 💬 Example Questions

```
What is the total sales revenue?

Top 5 product categories by revenue

Which state generated the highest revenue?

Average order value

Top 10 customers by spending
```

---

# 🚀 Getting Started

Clone the repository

```bash
git clone https://github.com/SiddSynth/querymate-ai-business-intelligence.git
```

Install dependencies

```bash
pip install -r requirements.txt
```

Run the notebooks in order

```
01_EDA

↓

02_RFM

↓

03_Forecasting

↓

04_QueryMate
```

---

# 📊 Dataset

Olist Brazilian E-Commerce Dataset

More than **100,000+ e-commerce orders** were analyzed to generate customer insights and build AI-powered business intelligence workflows.

---

# 👨‍💻 Author

**Siddharth Sharma**

LinkedIn:
(Add your LinkedIn URL)

GitHub:
https://github.com/SiddSynth