from flask import Flask, request, jsonify, render_template, g
import sqlite3
from datetime import datetime

app = Flask(__name__)
DATABASE = 'food_tracker.db'

# --- Database helpers ---

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

def init_db():
    db = get_db()
    db.execute(
        '''CREATE TABLE IF NOT EXISTS entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            expiry_date TEXT NOT NULL,
            category TEXT NOT NULL,
            notes TEXT,
            created_at TEXT NOT NULL
        )'''
    )
    db.commit()

def setup():
    init_db()

# --- API routes ---

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/entries', methods=['GET', 'POST'])
def entries():
    db = get_db()
    if request.method == 'POST':
        data = request.json or {}
        name = data.get('name', '').strip()
        quantity = int(data.get('quantity', 0))
        expiry_date = data.get('expiry_date', '').strip()
        category = data.get('category', '').strip()
        notes = data.get('notes', '').strip()
        created_at = datetime.utcnow().isoformat()

        if not name or not expiry_date or not category or quantity <= 0:
            return jsonify({'error': 'Invalid input'}), 400

        cursor = db.execute(
            'INSERT INTO entries (name, quantity, expiry_date, category, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            (name, quantity, expiry_date, category, notes, created_at)
        )
        db.commit()
        entry_id = cursor.lastrowid
        entry = db.execute('SELECT * FROM entries WHERE id = ?', (entry_id,)).fetchone()
        return jsonify(dict(entry)), 201

    rows = db.execute('SELECT * FROM entries ORDER BY expiry_date ASC, created_at DESC').fetchall()
    return jsonify([dict(row) for row in rows])

@app.route('/api/summary')
def summary():
    db = get_db()
    rows = db.execute('SELECT category, SUM(quantity) AS total_quantity FROM entries GROUP BY category').fetchall()
    category_data = [{ 'category': row['category'], 'quantity': row['total_quantity'] } for row in rows]

    timeline_rows = db.execute('SELECT expiry_date, SUM(quantity) AS total_quantity FROM entries GROUP BY expiry_date ORDER BY expiry_date ASC').fetchall()
    timeline_data = [{ 'expiry_date': row['expiry_date'], 'quantity': row['total_quantity'] } for row in timeline_rows]

    return jsonify({
        'byCategory': category_data,
        'byExpiryDate': timeline_data
    })

if __name__ == '__main__':
    with app.app_context():
        setup()
    app.run(debug=True)
