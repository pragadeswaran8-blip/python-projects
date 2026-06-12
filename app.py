from flask import Flask, request, jsonify, render_template_string, send_file
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_mail import Mail, Message
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta
from sqlalchemy import text
import jwt as PyJWT
import os
import requests as http_requests


app = Flask(__name__)
CORS(app)

# ─── CONFIGURATION ───────────────────────────────────────────────────────────
app.config['SQLALCHEMY_DATABASE_URI'] = "postgresql://neondb_owner:npg_NdHcx5KtT2rn@ep-green-moon-ab4jb2eh-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# JWT
JWT_SECRET = os.environ.get('JWT_SECRET', 'nptel-jwt-secret-key-2024-secure')
JWT_EXPIRY_HOURS = 24

# Flask-Mail (Gmail SMTP — set env vars for production)
app.config['MAIL_SERVER']   = 'smtp.gmail.com'
app.config['MAIL_PORT']     = 587
app.config['MAIL_USE_TLS']  = True
app.config['MAIL_USERNAME'] = os.environ.get('MAIL_USERNAME', '')
app.config['MAIL_PASSWORD'] = os.environ.get('MAIL_PASSWORD', '')
app.config['MAIL_DEFAULT_SENDER'] = ('NPTEL Elite', os.environ.get('MAIL_USERNAME', ''))



mail = Mail(app)
db   = SQLAlchemy(app)

# ─── HELPERS ─────────────────────────────────────────────────────────────────

def make_token(payload: dict) -> str:
    payload['exp'] = datetime.utcnow() + timedelta(hours=JWT_EXPIRY_HOURS)
    return PyJWT.encode(payload, JWT_SECRET, algorithm='HS256')

def decode_token(token: str):
    return PyJWT.decode(token, JWT_SECRET, algorithms=['HS256'])

def send_email(to: str, subject: str, html: str):
    """Send email; silently ignores errors so the app never crashes on email failure."""
    try:
        if not app.config['MAIL_USERNAME']:
            print(f"[EMAIL] Would send to {to}: {subject}")
            return
        with app.app_context():
            msg = Message(subject=subject, recipients=[to], html=html)
            mail.send(msg)
    except Exception as e:
        print(f"[EMAIL ERROR] {e}")

def get_bearer_token():
    auth = request.headers.get('Authorization', '')
    return auth.replace('Bearer ', '').strip() if auth.startswith('Bearer ') else None

# ─── MODELS ──────────────────────────────────────────────────────────────────

class Student(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    name        = db.Column(db.String(100), nullable=False)
    email       = db.Column(db.String(100), unique=True, nullable=False)
    password    = db.Column(db.String(200), nullable=False)
    role        = db.Column(db.String(20),  default='student')
    profile_img   = db.Column(db.String(500), default="https://cdn-icons-png.flaticon.com/512/3135/3135715.png")
    twofa_enabled = db.Column(db.Boolean, default=False)
    referral_code = db.Column(db.String(20))
    enrollments = db.relationship('Enrollment', backref='student', cascade="all, delete-orphan", lazy=True)

class Course(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    title       = db.Column(db.String(200), nullable=False)
    instructor  = db.Column(db.String(100), nullable=False)
    price       = db.Column(db.Integer,     nullable=False)
    category    = db.Column(db.String(100), default="General")
    img         = db.Column(db.String(500))
    youtube_url = db.Column(db.String(500))
    description = db.Column(db.Text)
    tutor_bio   = db.Column(db.Text)
    syllabus    = db.Column(db.Text)
    enrollments = db.relationship('Enrollment',   backref='course', cascade="all, delete-orphan", lazy=True)
    classes     = db.relationship('ClassSession', backref='course', cascade="all, delete-orphan", lazy=True)

class Enrollment(db.Model):
    id              = db.Column(db.Integer, primary_key=True)
    student_id      = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    course_id       = db.Column(db.Integer, db.ForeignKey('course.id'),  nullable=False)
    status          = db.Column(db.String(50), default='awaiting_payment')
    progress        = db.Column(db.Integer,    default=0)
    razorpay_order  = db.Column(db.String(100))
    razorpay_payment= db.Column(db.String(100))
    paid_at         = db.Column(db.String(50))

class Faculty(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    name        = db.Column(db.String(100), nullable=False)
    email       = db.Column(db.String(100), unique=True, nullable=False)
    password    = db.Column(db.String(200), nullable=False)
    department  = db.Column(db.String(100), default='General')
    profile_img = db.Column(db.String(500))

class ClassSession(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    course_id    = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    title        = db.Column(db.String(200), nullable=False)
    session_type = db.Column(db.String(50),  default='Lecture')
    video_url    = db.Column(db.String(500))
    meet_url     = db.Column(db.String(500))   # ← Live class Meet/Zoom link
    live_date    = db.Column(db.String(100))   # ← Scheduled date-time string
    duration_min = db.Column(db.Integer, default=60)
    session_date = db.Column(db.String(50))
    description  = db.Column(db.Text)

class Assignment(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    student_id   = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    course_id    = db.Column(db.Integer, db.ForeignKey('course.id'),  nullable=False)
    title        = db.Column(db.String(200), nullable=False)
    content      = db.Column(db.Text)
    submitted_at = db.Column(db.String(50))
    status       = db.Column(db.String(30), default='pending')
    feedback     = db.Column(db.Text)
    score        = db.Column(db.Integer)

class Quiz(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    course_id   = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    session_id  = db.Column(db.Integer, db.ForeignKey('class_session.id'), nullable=True)
    title       = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    created_at  = db.Column(db.String(50))
    course      = db.relationship('Course', backref=db.backref('quizzes', cascade='all, delete-orphan', lazy=True))
    questions   = db.relationship('QuizQuestion', backref='quiz', cascade='all, delete-orphan', lazy=True)

class QuizQuestion(db.Model):
    id             = db.Column(db.Integer, primary_key=True)
    quiz_id        = db.Column(db.Integer, db.ForeignKey('quiz.id'), nullable=False)
    question_text  = db.Column(db.Text, nullable=False)
    max_score      = db.Column(db.Integer, default=10)
    question_order = db.Column(db.Integer, default=1)

class QuizResponse(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    quiz_id      = db.Column(db.Integer, db.ForeignKey('quiz.id'),          nullable=False)
    question_id  = db.Column(db.Integer, db.ForeignKey('quiz_question.id'), nullable=False)
    student_id   = db.Column(db.Integer, db.ForeignKey('student.id'),       nullable=False)
    answer_text  = db.Column(db.Text)
    submitted_at = db.Column(db.String(50))
    score        = db.Column(db.Integer)
    feedback     = db.Column(db.Text)
    status       = db.Column(db.String(20), default='pending')

class ForumPost(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=True)
    faculty_id = db.Column(db.Integer, db.ForeignKey('faculty.id'), nullable=True)
    title      = db.Column(db.String(300), nullable=False)
    body       = db.Column(db.Text, nullable=False)
    posted_at  = db.Column(db.String(50))
    upvotes    = db.Column(db.Integer, default=0)
    replies    = db.relationship('ForumReply', backref='post', cascade='all, delete-orphan', lazy=True)

class ForumReply(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    post_id    = db.Column(db.Integer, db.ForeignKey('forum_post.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=True)
    faculty_id = db.Column(db.Integer, db.ForeignKey('faculty.id'), nullable=True)
    body       = db.Column(db.Text, nullable=False)
    replied_at = db.Column(db.String(50))
    is_faculty = db.Column(db.Boolean, default=False)

class CourseRating(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    rating     = db.Column(db.Integer, nullable=False)
    review     = db.Column(db.Text)
    rated_at   = db.Column(db.String(50))

class Announcement(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    faculty_id = db.Column(db.Integer, db.ForeignKey('faculty.id'), nullable=False)
    title      = db.Column(db.String(300), nullable=False)
    body       = db.Column(db.Text, nullable=False)
    posted_at  = db.Column(db.String(50))

class Bookmark(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)

class CourseResource(db.Model):
    """Uploaded resources per course/session (PDFs, slides, links)."""
    id            = db.Column(db.Integer, primary_key=True)
    course_id     = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    session_id    = db.Column(db.Integer, db.ForeignKey('class_session.id'), nullable=True)
    faculty_id    = db.Column(db.Integer, db.ForeignKey('faculty.id'), nullable=False)
    title         = db.Column(db.String(300), nullable=False)
    resource_type = db.Column(db.String(50), default='link')   # link | pdf | slide | video
    url           = db.Column(db.String(1000))
    uploaded_at   = db.Column(db.String(50))

class Waitlist(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'),  nullable=False)
    joined_at  = db.Column(db.String(50))

# ─── MIGRATIONS ──────────────────────────────────────────────────────────────

def run_migrations():
    stmts = [
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS youtube_url VARCHAR(500)",
        "ALTER TABLE quiz ADD COLUMN IF NOT EXISTS session_id INTEGER REFERENCES class_session(id) ON DELETE SET NULL",
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS tutor_bio TEXT",
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS syllabus TEXT",
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS description TEXT",
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS category VARCHAR(100) DEFAULT 'General'",
        "ALTER TABLE course ADD COLUMN IF NOT EXISTS img VARCHAR(500)",
        "ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0",
        "ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS razorpay_order VARCHAR(100)",
        "ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS razorpay_payment VARCHAR(100)",
        "ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS paid_at VARCHAR(50)",
        "ALTER TABLE student ADD COLUMN IF NOT EXISTS profile_img VARCHAR(500) DEFAULT 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png'",
        "ALTER TABLE faculty ADD COLUMN IF NOT EXISTS profile_img VARCHAR(500)",
        "ALTER TABLE class_session ADD COLUMN IF NOT EXISTS meet_url VARCHAR(500)",
        "ALTER TABLE class_session ADD COLUMN IF NOT EXISTS live_date VARCHAR(100)",
        "ALTER TABLE student ADD COLUMN IF NOT EXISTS twofa_enabled BOOLEAN DEFAULT FALSE",
        "ALTER TABLE student ADD COLUMN IF NOT EXISTS referral_code VARCHAR(20)",
    ]
    for sql in stmts:
        try:
            db.session.execute(text(sql))
        except Exception as e:
            print(f"Migration skipped: {e}")
    db.session.commit()
    print("✔ Migrations complete.")

with app.app_context():
    db.create_all()
    run_migrations()

    if not Course.query.first():
        courses = [
            Course(title="Python for Data Science", instructor="Prof. Raghunathan", price=1200,
                   category="Data Science",
                   img="https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=500",
                   youtube_url="https://www.youtube.com/watch?v=LHBE6Q9XlzI",
                   description="Master Python for data analysis, visualization, and statistical modeling.",
                   tutor_bio="Senior Professor at IIT Madras with 20 years of research experience.",
                   syllabus="Week 1: Python Basics\nWeek 2: Pandas & NumPy\nWeek 3: Visualization\nWeek 4: Statistics"),
            Course(title="Advanced Java Programming", instructor="Prof. Debasis Samanta", price=1500,
                   category="Programming",
                   img="https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500",
                   youtube_url="https://www.youtube.com/watch?v=xk4_1vDrzzo",
                   description="Deep dive into Java Collections, Multithreading, and JVM internals.",
                   tutor_bio="Professor at IIT Kharagpur, author of 3 Java textbooks.",
                   syllabus="Week 1: JVM Architecture\nWeek 2: Generics & Collections\nWeek 3: Multithreading"),
            Course(title="Digital Marketing 101", instructor="Dr. Aradhna Malik", price=999,
                   category="Management",
                   img="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=500",
                   youtube_url="https://www.youtube.com/watch?v=nU-IIXBWlS4",
                   description="Learn SEO, SEM, and Social Media strategies.",
                   tutor_bio="Expert in Business Communication at IIM.",
                   syllabus="Week 1: SEO Basics\nWeek 2: Social Media Campaigns\nWeek 3: Analytics"),
            Course(title="Cloud Computing Basics", instructor="Prof. Soumya Kanti Ghosh", price=2100,
                   category="Engineering",
                   img="https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=500",
                   youtube_url="https://www.youtube.com/watch?v=M988_fsOSWo",
                   description="Introduction to Cloud infrastructure and Azure/AWS.",
                   tutor_bio="Faculty at IIT Kharagpur, expert in Distributed Systems.",
                   syllabus="Week 1: Intro to Cloud\nWeek 2: Virtualization\nWeek 3: AWS Basics"),
        ]
        db.session.add_all(courses)
        db.session.commit()

    if not Faculty.query.first():
        faculty_accounts = [
            Faculty(name="Dr. Sarah Chen",       email="sarah.chen@nptel.in",  password=generate_password_hash("faculty@123"), department="Quantum Physics"),
            Faculty(name="Prof. Julian Vane",     email="julian.vane@nptel.in", password=generate_password_hash("faculty@123"), department="Artificial Intelligence"),
            Faculty(name="Prof. Raghunathan",     email="raghunathan@nptel.in", password=generate_password_hash("faculty@123"), department="Data Science"),
            Faculty(name="Prof. Debasis Samanta", email="debasis@nptel.in",     password=generate_password_hash("faculty@123"), department="Programming"),
            Faculty(name="Dr. Aradhna Malik",     email="aradhna@nptel.in",     password=generate_password_hash("faculty@123"), department="Management"),
        ]
        db.session.add_all(faculty_accounts)
        db.session.commit()

# ═══════════════════════════════════════════════════════════════════════════════
# AUTH
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/admin-login', methods=['POST'])
def admin_login():
    data = request.json
    if data.get('email') == 'admin@nptel.in' and data.get('password') == 'admin123':
        token = make_token({'id': 0, 'role': 'admin', 'email': 'admin@nptel.in'})
        return jsonify({"status": "success", "role": "admin", "token": token}), 200
    return jsonify({"status": "error", "message": "Access Denied"}), 401

@app.route('/api/faculty-login', methods=['POST'])
def faculty_login():
    data    = request.json
    faculty = Faculty.query.filter_by(email=data.get('email', '').lower().strip()).first()
    if faculty and check_password_hash(faculty.password, data.get('password', '')):
        token = make_token({'id': faculty.id, 'role': 'faculty', 'name': faculty.name})
        return jsonify({
            "status": "success",
            "faculty_id": faculty.id,
            "name": faculty.name,
            "department": faculty.department,
            "token": token
        }), 200
    return jsonify({"status": "error", "message": "Invalid faculty credentials"}), 401

@app.route('/api/signup', methods=['POST'])
def signup():
    data = request.json
    if Student.query.filter_by(email=data['email']).first():
        return jsonify({"status": "error", "message": "Email already exists"}), 400
    new_student = Student(
        name=data['name'], email=data['email'],
        password=generate_password_hash(data['password']),
        role=data.get('role', 'student')
    )
    db.session.add(new_student)
    db.session.commit()
    token = make_token({'id': new_student.id, 'role': 'student', 'name': new_student.name})
    return jsonify({"status": "success", "student_id": new_student.id, "name": new_student.name, "token": token}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data    = request.json
    student = Student.query.filter_by(email=data['email']).first()
    if student and check_password_hash(student.password, data['password']):
        token = make_token({'id': student.id, 'role': 'student', 'name': student.name})
        return jsonify({
            "status": "success",
            "student_id": student.id,
            "name": student.name,
            "role": student.role,
            "profile_img": student.profile_img,
            "twofa_enabled": student.twofa_enabled or False,
            "token": token
        })
    return jsonify({"status": "error", "message": "Invalid credentials"}), 401

@app.route('/api/verify-token', methods=['POST'])
def verify_token():
    token = get_bearer_token() or (request.json or {}).get('token')
    if not token:
        return jsonify({"valid": False}), 401
    try:
        payload = decode_token(token)
        return jsonify({"valid": True, "payload": payload}), 200
    except PyJWT.ExpiredSignatureError:
        return jsonify({"valid": False, "message": "Token expired"}), 401
    except Exception:
        return jsonify({"valid": False, "message": "Invalid token"}), 401

# ═══════════════════════════════════════════════════════════════════════════════
# COURSES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses', methods=['GET', 'POST'])
def manage_courses():
    try:
        if request.method == 'POST':
            data = request.get_json()
            new_course = Course(
                title=data.get('title'),
                instructor=data.get('instructor', 'Faculty'),
                price=int(data.get('price') or 0),
                category=data.get('category', 'General'),
                img=data.get('img'),
                youtube_url=data.get('youtube_url'),
                description=data.get('description'),
                syllabus=data.get('syllabus'),
                tutor_bio=data.get('tutor_bio', '')
            )
            db.session.add(new_course)
            db.session.commit()
            return jsonify({"status": "success", "course_id": new_course.id}), 201

        courses = Course.query.all()
        return jsonify([{
            "id": c.id, "title": c.title, "instructor": c.instructor,
            "price": c.price, "img": c.img, "description": c.description,
            "youtube_url": c.youtube_url, "category": c.category,
            "syllabus": c.syllabus, "tutor_bio": c.tutor_bio
        } for c in courses])
    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500

@app.route('/api/courses/<int:course_id>', methods=['DELETE'])
def delete_course(course_id):
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({"message": "Course not found"}), 404
    db.session.delete(course)
    db.session.commit()
    return jsonify({"status": "success"}), 200

@app.route('/api/courses/search', methods=['GET'])
def search_courses():
    q         = request.args.get('q', '').lower().strip()
    category  = request.args.get('category', '').strip()
    max_price = request.args.get('max_price', type=int)
    courses   = Course.query.all()
    results   = []
    for c in courses:
        if q and q not in c.title.lower() and q not in (c.instructor or '').lower() and q not in (c.description or '').lower():
            continue
        if category and (c.category or '').lower() != category.lower():
            continue
        if max_price and c.price > max_price:
            continue
        results.append({
            'id': c.id, 'title': c.title, 'instructor': c.instructor,
            'price': c.price, 'img': c.img, 'category': c.category,
            'description': c.description, 'syllabus': c.syllabus,
            'tutor_bio': c.tutor_bio, 'youtube_url': c.youtube_url
        })
    return jsonify(results), 200

# ═══════════════════════════════════════════════════════════════════════════════
# CLASS SESSIONS  (with Live Class Scheduling)
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/sessions', methods=['GET', 'POST'])
def manage_sessions(course_id):
    if request.method == 'POST':
        data = request.get_json()
        s = ClassSession(
            course_id=course_id,
            title=data.get('title'),
            session_type=data.get('session_type', 'Lecture'),
            video_url=data.get('video_url'),
            meet_url=data.get('meet_url'),          # ← Live Meet/Zoom link
            live_date=data.get('live_date'),         # ← Scheduled date-time
            duration_min=int(data.get('duration_min') or 60),
            session_date=data.get('session_date'),
            description=data.get('description')
        )
        db.session.add(s)
        db.session.commit()

        # ── EMAIL NOTIFICATION: notify enrolled students of live class ──
        if s.meet_url and s.live_date:
            course = db.session.get(Course, course_id)
            enrolled = Enrollment.query.filter_by(course_id=course_id, status='Paid').all()
            for enr in enrolled:
                student = db.session.get(Student, enr.student_id)
                if student:
                    send_email(
                        student.email,
                        f"📅 Live Class Scheduled: {s.title}",
                        f"""
                        <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#f8f9ff;padding:30px;border-radius:12px;">
                            <h2 style="color:#0056b3;">📅 Live Class Scheduled</h2>
                            <p>Hi <strong>{student.name}</strong>,</p>
                            <p>A new live class has been scheduled for <strong>{course.title if course else 'your course'}</strong>.</p>
                            <table style="width:100%;background:#fff;border-radius:8px;padding:20px;margin:16px 0;">
                                <tr><td style="color:#666;padding:6px 0;">Session</td><td><strong>{s.title}</strong></td></tr>
                                <tr><td style="color:#666;padding:6px 0;">Date & Time</td><td><strong>{s.live_date}</strong></td></tr>
                            </table>
                            <a href="{s.meet_url}" style="display:inline-block;background:#0056b3;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;">
                                🎥 Join Live Class
                            </a>
                            <p style="margin-top:20px;color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
                        </div>"""
                    )
        return jsonify({"status": "success", "session_id": s.id}), 201

    sessions = ClassSession.query.filter_by(course_id=course_id).all()
    return jsonify([{
        "id": s.id, "title": s.title, "session_type": s.session_type,
        "video_url": s.video_url, "meet_url": s.meet_url, "live_date": s.live_date,
        "duration_min": s.duration_min, "session_date": s.session_date,
        "description": s.description
    } for s in sessions])

@app.route('/api/sessions/<int:session_id>', methods=['DELETE'])
def delete_session(session_id):
    s = db.session.get(ClassSession, session_id)
    if not s:
        return jsonify({"message": "Session not found"}), 404
    db.session.delete(s)
    db.session.commit()
    return jsonify({"status": "success"}), 200

# ═══════════════════════════════════════════════════════════════════════════════
# ASSIGNMENTS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/assignments', methods=['GET', 'POST'])
def manage_assignments():
    if request.method == 'POST':
        data = request.get_json()
        a = Assignment(
            student_id=data['student_id'], course_id=data['course_id'],
            title=data.get('title', 'Assignment'),
            content=data.get('content', ''),
            submitted_at=data.get('submitted_at'), status='pending'
        )
        db.session.add(a)
        db.session.commit()

        # ── EMAIL: notify faculty of new assignment submission ──
        course   = db.session.get(Course, data['course_id'])
        student  = db.session.get(Student, data['student_id'])
        faculty  = Faculty.query.filter_by(name=course.instructor if course else '').first() if course else None
        if faculty and student and course:
            send_email(
                faculty.email,
                f"📝 New Assignment Submitted: {a.title}",
                f"""
                <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#f0fff8;padding:30px;border-radius:12px;">
                    <h2 style="color:#00796b;">📝 Assignment Submission</h2>
                    <p><strong>{student.name}</strong> has submitted an assignment for <strong>{course.title}</strong>.</p>
                    <p><strong>Assignment:</strong> {a.title}</p>
                    <p>Please log in to review and grade the submission.</p>
                    <p style="margin-top:20px;color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
                </div>"""
            )
        return jsonify({"status": "success", "assignment_id": a.id}), 201

    assignments = Assignment.query.all()
    result = []
    for a in assignments:
        s = db.session.get(Student, a.student_id)
        c = db.session.get(Course, a.course_id)
        result.append({
            "id": a.id, "student_id": a.student_id, "course_id": a.course_id,
            "student": s.name if s else "Unknown", "email": s.email if s else "",
            "course": c.title if c else "Unknown",
            "title": a.title, "content": a.content,
            "submitted": a.submitted_at, "status": a.status,
            "feedback": a.feedback, "score": a.score
        })
    return jsonify(result), 200

@app.route('/api/assignments/<int:assignment_id>/validate', methods=['POST'])
def validate_assignment(assignment_id):
    data = request.get_json()
    a    = db.session.get(Assignment, assignment_id)
    if not a:
        return jsonify({"message": "Assignment not found"}), 404
    a.status   = data.get('status', 'pending')
    a.feedback = data.get('feedback', '')
    a.score    = data.get('score')
    new_progress = data.get('progress')
    if new_progress is not None:
        enr = Enrollment.query.filter_by(student_id=a.student_id, course_id=a.course_id).first()
        if enr:
            enr.progress = int(new_progress)
    db.session.commit()

    # ── EMAIL: notify student of grade/feedback ──
    student = db.session.get(Student, a.student_id)
    course  = db.session.get(Course, a.course_id)
    if student and a.status in ('approved', 'rejected'):
        emoji   = '✅' if a.status == 'approved' else '❌'
        send_email(
            student.email,
            f"{emoji} Assignment {a.status.title()}: {a.title}",
            f"""
            <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#f8f9ff;padding:30px;border-radius:12px;">
                <h2 style="color:#0056b3;">{emoji} Assignment {a.status.title()}</h2>
                <p>Hi <strong>{student.name}</strong>,</p>
                <p>Your assignment <strong>"{a.title}"</strong> for <strong>{course.title if course else 'your course'}</strong> has been evaluated.</p>
                <table style="width:100%;background:#fff;border-radius:8px;padding:20px;margin:16px 0;">
                    <tr><td style="color:#666;">Status</td><td><strong>{a.status.title()}</strong></td></tr>
                    <tr><td style="color:#666;">Score</td><td><strong>{a.score if a.score is not None else 'N/A'}</strong></td></tr>
                    <tr><td style="color:#666;">Feedback</td><td>{a.feedback or '—'}</td></tr>
                </table>
                <p style="margin-top:20px;color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
            </div>"""
        )
    return jsonify({"status": "success", "assignment_id": a.id}), 200

@app.route('/api/students/<int:student_id>/assignments', methods=['GET'])
def student_assignments(student_id):
    assignments = Assignment.query.filter_by(student_id=student_id).all()
    result = []
    for a in assignments:
        c = db.session.get(Course, a.course_id)
        result.append({
            "id": a.id, "course": c.title if c else "Unknown",
            "title": a.title, "status": a.status,
            "feedback": a.feedback, "score": a.score, "submitted": a.submitted_at
        })
    return jsonify(result), 200

@app.route('/api/faculty/course/<int:course_id>/assignment-status', methods=['GET'])
def course_assignment_status(course_id):
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({"message": "Course not found"}), 404
    enrollments = Enrollment.query.filter_by(course_id=course_id, status='Paid').all()
    result = []
    for enr in enrollments:
        student = db.session.get(Student, enr.student_id)
        if not student:
            continue
        assignments = Assignment.query.filter_by(
            student_id=student.id, course_id=course_id
        ).order_by(Assignment.id.desc()).all()
        result.append({
            "student_id": student.id, "student_name": student.name,
            "student_email": student.email, "profile_img": student.profile_img,
            "progress": enr.progress, "enrollment_id": enr.id,
            "submitted": len(assignments) > 0,
            "assignment_count": len(assignments),
            "assignments": [{
                "id": a.id, "title": a.title, "content": a.content,
                "submitted_at": a.submitted_at, "status": a.status,
                "feedback": a.feedback, "score": a.score
            } for a in assignments]
        })
    return jsonify({
        "course": {"id": course.id, "title": course.title, "instructor": course.instructor},
        "students": result,
        "total_enrolled":      len(result),
        "submitted_count":     sum(1 for s in result if s["submitted"]),
        "not_submitted_count": sum(1 for s in result if not s["submitted"])
    }), 200

@app.route('/api/enrollment/update-progress', methods=['POST'])
def update_enrollment_progress():
    data = request.get_json()
    enr  = Enrollment.query.filter_by(
        student_id=data.get('student_id'), course_id=data.get('course_id')
    ).first()
    if not enr:
        return jsonify({"message": "Enrollment not found"}), 404
    enr.progress = max(0, min(100, int(data.get('progress', enr.progress))))
    db.session.commit()
    return jsonify({"status": "success", "progress": enr.progress}), 200

# ═══════════════════════════════════════════════════════════════════════════════
# ADMIN — FACULTY & STUDENTS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/admin/faculty', methods=['GET', 'POST'])
def admin_manage_faculty():
    if request.method == 'POST':
        data  = request.get_json()
        name  = data.get('name', '').strip()
        email = data.get('email', '').strip().lower()
        dept  = data.get('department', 'General').strip()
        pwd   = data.get('password', 'faculty@123')
        if not name or not email:
            return jsonify({"message": "Name and email are required"}), 400
        if Faculty.query.filter_by(email=email).first():
            return jsonify({"message": "Email already exists"}), 400
        db.session.add(Faculty(name=name, email=email,
                               password=generate_password_hash(pwd), department=dept))
        db.session.commit()
        return jsonify({"status": "success"}), 201
    faculty = Faculty.query.order_by(Faculty.id).all()
    return jsonify([{"id": f.id, "name": f.name, "email": f.email, "department": f.department} for f in faculty]), 200

@app.route('/api/admin/faculty/<int:faculty_id>', methods=['PUT', 'DELETE'])
def admin_faculty_detail(faculty_id):
    f = db.session.get(Faculty, faculty_id)
    if not f:
        return jsonify({"message": "Faculty not found"}), 404
    if request.method == 'DELETE':
        db.session.delete(f)
        db.session.commit()
        return jsonify({"status": "success"}), 200
    data = request.get_json()
    f.name = data.get('name', f.name).strip()
    f.department = data.get('department', f.department).strip()
    new_email = data.get('email', f.email).strip().lower()
    if new_email != f.email:
        if Faculty.query.filter_by(email=new_email).first():
            return jsonify({"message": "Email already in use"}), 400
        f.email = new_email
    if data.get('password'):
        f.password = generate_password_hash(data['password'])
    db.session.commit()
    return jsonify({"status": "success"}), 200

@app.route('/api/admin/stats', methods=['GET'])
def get_admin_stats():
    try:
        paid    = Enrollment.query.filter_by(status='Paid').all()
        revenue = sum(db.session.get(Course, e.course_id).price for e in paid if db.session.get(Course, e.course_id))
        return jsonify({
            "students":    Student.query.filter_by(role='student').count(),
            "courses":     Course.query.count(),
            "enrollments": len(paid),
            "revenue":     revenue
        }), 200
    except Exception as e:
        return jsonify({"message": str(e)}), 500

@app.route('/api/admin/student-reports', methods=['GET'])
def get_student_reports():
    try:
        students = Student.query.filter_by(role='student').all()
        report   = []
        for s in students:
            paid = Enrollment.query.filter_by(student_id=s.id, status='Paid').all()
            report.append({
                "id": s.id, "name": s.name, "email": s.email,
                "courses": [e.course.title for e in paid], "count": len(paid)
            })
        return jsonify(report), 200
    except Exception as e:
        return jsonify({"message": f"Report Error: {str(e)}"}), 500

@app.route('/api/admin/students/<int:student_id>', methods=['DELETE'])
def delete_student(student_id):
    try:
        student = db.session.get(Student, student_id)
        if not student:
            return jsonify({"message": "Student not found"}), 404
        db.session.delete(student)
        db.session.commit()
        return jsonify({"status": "success"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": str(e)}), 500

@app.route('/api/admin/analytics', methods=['GET'])
def admin_analytics():
    try:
        enrollments = Enrollment.query.filter_by(status='Paid').all()
        course_revenue = {}
        enroll_count   = {}
        for e in enrollments:
            c = db.session.get(Course, e.course_id)
            if c:
                course_revenue[c.title] = course_revenue.get(c.title, 0) + c.price
                enroll_count[c.title]   = enroll_count.get(c.title, 0) + 1
        return jsonify({
            'course_revenue':   [{'course': k, 'revenue': v} for k, v in course_revenue.items()],
            'enrollment_count': [{'course': k, 'count': v}   for k, v in enroll_count.items()],
            'total_revenue':     sum(course_revenue.values()),
            'total_students':    Student.query.count(),
            'total_enrollments': len(enrollments),
            'total_courses':     Course.query.count()
        }), 200
    except Exception as e:
        return jsonify({'message': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# ENROLLMENT & PAYMENT
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/students/<int:student_id>/active-courses', methods=['GET'])
def get_student_courses(student_id):
    enrollments = Enrollment.query.filter_by(student_id=student_id, status='Paid').all()
    return jsonify([{
        "id":          enr.course.id,
        "title":       enr.course.title,
        "instructor":  enr.course.instructor,
        "img":         enr.course.img,
        "youtube_url": enr.course.youtube_url,
        "progress":    enr.progress,
        "paid_at":     enr.paid_at,
        "session_count": ClassSession.query.filter_by(course_id=enr.course.id).count()
    } for enr in enrollments])

@app.route('/api/enroll', methods=['POST'])
def enroll():
    data = request.json
    if Enrollment.query.filter_by(student_id=data['student_id'], course_id=data['course_id']).first():
        return jsonify({"status": "error", "message": "Already enrolled"}), 400
    db.session.add(Enrollment(student_id=data['student_id'], course_id=data['course_id']))
    db.session.commit()
    return jsonify({"status": "awaiting_payment"})

@app.route('/api/pay', methods=['POST'])
def pay():
    data       = request.json
    student_id = int(data.get('student_id', 0))
    course_id  = int(data.get('course_id', 0))

    # Validate student exists — catches stale localStorage session
    student = db.session.get(Student, student_id)
    if not student:
        return jsonify({"status": "error", "message": "SESSION_EXPIRED"}), 401

    # Validate course exists
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({"status": "error", "message": "Course not found"}), 404

    # Check if already fully paid
    enr = Enrollment.query.filter_by(student_id=student_id, course_id=course_id).first()
    if enr and enr.status == 'Paid':
        return jsonify({"status": "error", "message": "Already enrolled in this course"}), 400

    try:
        # Create enrollment if it doesn't exist yet
        if not enr:
            enr = Enrollment(student_id=student_id, course_id=course_id)
            db.session.add(enr)

        enr.status  = 'Paid'
        enr.paid_at = datetime.now().strftime('%d %b %Y %H:%M')
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": f"Database error: {str(e)}"}), 500

    # ── EMAIL: payment confirmation ──
    send_email(
        student.email,
        f"🎓 Enrollment Confirmed: {course.title}",
        f"""
        <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#f8f9ff;padding:30px;border-radius:12px;">
            <h2 style="color:#0056b3;">🎓 Enrollment Confirmed!</h2>
            <p>Hi <strong>{student.name}</strong>,</p>
            <p>You are now enrolled in <strong>{course.title}</strong>.</p>
            <table style="width:100%;background:#fff;border-radius:8px;padding:20px;margin:16px 0;">
                <tr><td style="color:#666;padding:6px 0;">Course</td><td><strong>{course.title}</strong></td></tr>
                <tr><td style="color:#666;padding:6px 0;">Instructor</td><td>{course.instructor}</td></tr>
                <tr><td style="color:#666;padding:6px 0;">Amount Paid</td><td><strong>₹{course.price}</strong></td></tr>
                <tr><td style="color:#666;padding:6px 0;">Date</td><td>{enr.paid_at}</td></tr>
            </table>
            <p>Login to your student dashboard to start learning!</p>
            <p style="margin-top:20px;color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
        </div>"""
    )
    return jsonify({"status": "success"})



# ─── INVOICE / RECEIPT PDF ────────────────────────────────────────────────────

@app.route('/api/invoice/<int:student_id>/<int:course_id>', methods=['GET'])
def generate_invoice(student_id, course_id):
    student = db.session.get(Student, student_id)
    course  = db.session.get(Course, course_id)
    enr     = Enrollment.query.filter_by(student_id=student_id, course_id=course_id, status='Paid').first()
    if not enr or not student or not course:
        return jsonify({'message': 'No paid enrollment found'}), 404

    invoice_no = f"NPT-{student_id:04d}-{course_id:04d}-{enr.id:05d}"
    paid_date  = enr.paid_at or datetime.now().strftime('%d %b %Y')

    html = f"""<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>Invoice #{invoice_no}</title>
<style>
  body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f0f4ff; margin: 0; padding: 40px; }}
  .inv {{ max-width: 720px; margin: auto; background: #fff; border-radius: 16px;
           box-shadow: 0 8px 40px rgba(0,86,179,0.12); overflow: hidden; }}
  .header {{ background: linear-gradient(135deg, #0056b3, #1a237e); color: #fff; padding: 36px 40px; }}
  .header h1 {{ margin: 0 0 4px; font-size: 1.6rem; letter-spacing: 2px; }}
  .header p  {{ margin: 0; opacity: .75; font-size: .9rem; }}
  .badge {{ display: inline-block; background: rgba(255,255,255,.2); border-radius: 20px;
             padding: 4px 14px; font-size: .75rem; letter-spacing: 1px; margin-top: 10px; }}
  .body {{ padding: 36px 40px; }}
  .row {{ display: flex; justify-content: space-between; margin-bottom: 28px; }}
  .col h3 {{ margin: 0 0 8px; font-size: .7rem; text-transform: uppercase;
              letter-spacing: 2px; color: #666; }}
  .col p  {{ margin: 0; font-size: .95rem; color: #1a1a2e; font-weight: 600; }}
  .col small {{ color: #888; font-weight: 400; font-size: .82rem; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 10px; }}
  th {{ background: #f0f4ff; padding: 12px 16px; text-align: left; font-size: .75rem;
        text-transform: uppercase; letter-spacing: 1px; color: #0056b3; }}
  td {{ padding: 16px; border-bottom: 1px solid #f0f0f5; font-size: .9rem; color: #333; }}
  .total-row td {{ font-weight: 700; font-size: 1rem; background: #f0f4ff; }}
  .footer {{ text-align: center; padding: 24px; color: #888; font-size: .8rem; border-top: 1px solid #eee; }}
  .status {{ display: inline-block; background: #e8f5e9; color: #2e7d32; border-radius: 20px;
              padding: 4px 14px; font-size: .78rem; font-weight: 700; }}
  @media print {{ body {{ background: #fff; padding: 0; }} .inv {{ box-shadow: none; }} }}
</style>
</head>
<body>
<div class="inv">
  <div class="header">
    <h1>🎓 NPTEL ELITE</h1>
    <p>Official Course Enrollment Receipt</p>
    <span class="badge">TAX INVOICE</span>
  </div>
  <div class="body">
    <div class="row">
      <div class="col">
        <h3>Invoice No.</h3>
        <p>{invoice_no}</p>
        <small>Date: {paid_date}</small>
      </div>
      <div class="col" style="text-align:right;">
        <h3>Status</h3>
        <span class="status">✓ PAID</span>
      </div>
    </div>
    <div class="row">
      <div class="col">
        <h3>Billed To</h3>
        <p>{student.name}</p>
        <small>{student.email}</small>
      </div>
      <div class="col" style="text-align:right;">
        <h3>Issued By</h3>
        <p>NPTEL Elite Academy</p>
        <small>billing@nptel-elite.in</small>
      </div>
    </div>
    <table>
      <thead><tr><th>Description</th><th>Instructor</th><th>Category</th><th>Amount</th></tr></thead>
      <tbody>
        <tr>
          <td>{course.title}</td>
          <td>{course.instructor}</td>
          <td>{course.category or 'General'}</td>
          <td>₹{course.price:,}</td>
        </tr>
        <tr class="total-row">
          <td colspan="3" style="text-align:right;">Total Paid</td>
          <td>₹{course.price:,}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="footer">
    <p>Thank you for learning with NPTEL Elite 🎓</p>
    <p>This is a computer-generated invoice. No signature required.</p>
    <button onclick="window.print()" style="margin-top:12px;padding:10px 24px;background:#0056b3;
      color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:.85rem;">
      🖨️ Print / Save PDF
    </button>
  </div>
</div>
</body></html>"""
    return html, 200, {'Content-Type': 'text/html'}

# ═══════════════════════════════════════════════════════════════════════════════
# QUIZZES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/quizzes', methods=['GET', 'POST'])
def manage_quizzes(course_id):
    if request.method == 'POST':
        data = request.get_json()
        q    = Quiz(
            course_id=course_id,
            session_id=data.get('session_id'),
            title=data.get('title', 'Quiz'),
            description=data.get('description', ''),
            created_at=datetime.now().strftime('%d %b %Y')
        )
        db.session.add(q)
        db.session.flush()
        for idx, qt in enumerate(data.get('questions', []), 1):
            db.session.add(QuizQuestion(
                quiz_id=q.id,
                question_text=qt.get('text', ''),
                max_score=int(qt.get('max_score', 10)),
                question_order=idx
            ))
        db.session.commit()
        return jsonify({"status": "success", "quiz_id": q.id}), 201

    quizzes = Quiz.query.filter_by(course_id=course_id).all()
    return jsonify([{
        "id": qz.id, "title": qz.title, "description": qz.description,
        "created_at": qz.created_at, "question_count": len(qz.questions),
        "session_id": qz.session_id
    } for qz in quizzes]), 200

@app.route('/api/quizzes/<int:quiz_id>', methods=['GET', 'DELETE'])
def quiz_detail(quiz_id):
    qz = db.session.get(Quiz, quiz_id)
    if not qz:
        return jsonify({"message": "Quiz not found"}), 404
    if request.method == 'DELETE':
        db.session.delete(qz)
        db.session.commit()
        return jsonify({"status": "success"}), 200
    questions = sorted(qz.questions, key=lambda x: x.question_order)
    return jsonify({
        "id": qz.id, "title": qz.title, "description": qz.description,
        "course_id": qz.course_id, "created_at": qz.created_at,
        "questions": [{"id": q.id, "text": q.question_text,
                       "max_score": q.max_score, "order": q.question_order}
                      for q in questions]
    }), 200

@app.route('/api/sessions/<int:session_id>/quizzes', methods=['GET'])
def get_session_quizzes(session_id):
    quizzes = Quiz.query.filter_by(session_id=session_id).all()
    return jsonify([{
        "id": qz.id, "title": qz.title, "description": qz.description,
        "created_at": qz.created_at, "question_count": len(qz.questions),
        "session_id": qz.session_id, "course_id": qz.course_id
    } for qz in quizzes]), 200

@app.route('/api/quizzes/<int:quiz_id>/submit', methods=['POST'])
def submit_quiz(quiz_id):
    data       = request.get_json()
    student_id = data.get('student_id')
    qz         = db.session.get(Quiz, quiz_id)
    if not qz:
        return jsonify({"message": "Quiz not found"}), 404
    if QuizResponse.query.filter_by(quiz_id=quiz_id, student_id=student_id).first():
        return jsonify({"message": "You have already submitted this quiz"}), 400
    submitted_at = datetime.now().strftime('%d %b %Y %H:%M')
    for ans in data.get('answers', []):
        db.session.add(QuizResponse(
            quiz_id=quiz_id, question_id=ans.get('question_id'),
            student_id=student_id,
            answer_text=ans.get('answer_text', ''),
            submitted_at=submitted_at, status='pending'
        ))
    db.session.commit()

    # ── EMAIL: notify faculty of quiz submission ──
    course  = db.session.get(Course, qz.course_id)
    student = db.session.get(Student, student_id)
    faculty = Faculty.query.filter_by(name=course.instructor if course else '').first() if course else None
    if faculty and student:
        send_email(
            faculty.email,
            f"📋 Quiz Submitted: {qz.title} by {student.name}",
            f"<p>Hi {faculty.name}, <b>{student.name}</b> has submitted the quiz <b>{qz.title}</b> for {course.title if course else ''}. Please log in to evaluate.</p>"
        )
    return jsonify({"status": "success"}), 201

@app.route('/api/quizzes/<int:quiz_id>/responses', methods=['GET'])
def get_quiz_responses(quiz_id):
    qz = db.session.get(Quiz, quiz_id)
    if not qz:
        return jsonify({"message": "Quiz not found"}), 404
    responses  = QuizResponse.query.filter_by(quiz_id=quiz_id).all()
    by_student = {}
    for r in responses:
        s = db.session.get(Student, r.student_id)
        if not s:
            continue
        if s.id not in by_student:
            by_student[s.id] = {
                "student_id": s.id, "student_name": s.name,
                "student_email": s.email, "answers": [], "overall_status": "pending"
            }
        q = db.session.get(QuizQuestion, r.question_id)
        by_student[s.id]["answers"].append({
            "response_id":   r.id,
            "question_id":   r.question_id,
            "question_text": q.question_text if q else "",
            "max_score":     q.max_score     if q else 10,
            "answer_text":   r.answer_text,
            "score":         r.score,
            "feedback":      r.feedback,
            "status":        r.status,
            "submitted_at":  r.submitted_at
        })
        if r.status == "evaluated":
            by_student[s.id]["overall_status"] = "evaluated"
    return jsonify(list(by_student.values())), 200

@app.route('/api/quiz-responses/<int:response_id>/evaluate', methods=['POST'])
def evaluate_response(response_id):
    r = db.session.get(QuizResponse, response_id)
    if not r:
        return jsonify({"message": "Response not found"}), 404
    data     = request.get_json()
    r.score  = data.get('score')
    r.feedback = data.get('feedback', '')
    r.status = 'evaluated'
    db.session.commit()

    # ── EMAIL: notify student of quiz result ──
    student = db.session.get(Student, r.student_id)
    qz      = db.session.get(Quiz, r.quiz_id)
    q       = db.session.get(QuizQuestion, r.question_id)
    if student and qz:
        send_email(
            student.email,
            f"📊 Quiz Evaluated: {qz.title}",
            f"""
            <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#f8f9ff;padding:30px;border-radius:12px;">
                <h2 style="color:#0056b3;">📊 Your Quiz Has Been Evaluated</h2>
                <p>Hi <strong>{student.name}</strong>, your answer for <strong>{qz.title}</strong> has been graded.</p>
                <table style="width:100%;background:#fff;border-radius:8px;padding:20px;margin:16px 0;">
                    <tr><td style="color:#666;">Question</td><td>{q.question_text if q else ''}</td></tr>
                    <tr><td style="color:#666;">Score</td><td><strong>{r.score} / {q.max_score if q else 10}</strong></td></tr>
                    <tr><td style="color:#666;">Feedback</td><td>{r.feedback or '—'}</td></tr>
                </table>
                <p style="color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
            </div>"""
        )
    return jsonify({"status": "success"}), 200

@app.route('/api/students/<int:student_id>/quiz-results', methods=['GET'])
def student_quiz_results(student_id):
    responses = QuizResponse.query.filter_by(student_id=student_id).all()
    by_quiz   = {}
    for r in responses:
        qz = db.session.get(Quiz, r.quiz_id)
        if not qz:
            continue
        if qz.id not in by_quiz:
            by_quiz[qz.id] = {
                "quiz_id": qz.id, "quiz_title": qz.title,
                "course_id": qz.course_id, "answers": [], "submitted_at": r.submitted_at
            }
        q = db.session.get(QuizQuestion, r.question_id)
        by_quiz[qz.id]["answers"].append({
            "question_text": q.question_text if q else "",
            "max_score":     q.max_score     if q else 10,
            "answer_text":   r.answer_text,
            "score":         r.score,
            "feedback":      r.feedback,
            "status":        r.status
        })
    return jsonify(list(by_quiz.values())), 200

# ═══════════════════════════════════════════════════════════════════════════════
# DISCUSSION FORUM
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/forum', methods=['GET', 'POST'])
def forum_posts(course_id):
    if request.method == 'POST':
        data = request.get_json()
        p = ForumPost(
            course_id=course_id,
            student_id=data.get('student_id'),
            faculty_id=data.get('faculty_id'),
            title=data.get('title', ''),
            body=data.get('body', ''),
            posted_at=datetime.now().strftime('%d %b %Y %H:%M')
        )
        db.session.add(p)
        db.session.commit()
        return jsonify({'status': 'success', 'post_id': p.id}), 201

    posts  = ForumPost.query.filter_by(course_id=course_id).order_by(ForumPost.id.desc()).all()
    result = []
    for p in posts:
        author = 'Unknown'
        is_fac = False
        if p.student_id:
            s = db.session.get(Student, p.student_id)
            author = s.name if s else 'Student'
        elif p.faculty_id:
            f = db.session.get(Faculty, p.faculty_id)
            author = (f.name if f else 'Faculty') + ' (Faculty)'
            is_fac = True
        result.append({
            'id': p.id, 'title': p.title, 'body': p.body,
            'posted_at': p.posted_at, 'upvotes': p.upvotes,
            'author': author, 'is_faculty': is_fac, 'reply_count': len(p.replies)
        })
    return jsonify(result), 200

@app.route('/api/forum/posts/<int:post_id>/upvote', methods=['POST'])
def upvote_post(post_id):
    p = db.session.get(ForumPost, post_id)
    if not p:
        return jsonify({'message': 'Not found'}), 404
    p.upvotes = (p.upvotes or 0) + 1
    db.session.commit()
    return jsonify({'status': 'success', 'upvotes': p.upvotes}), 200

@app.route('/api/forum/posts/<int:post_id>/replies', methods=['GET', 'POST'])
def forum_replies(post_id):
    if request.method == 'POST':
        data   = request.get_json()
        is_fac = bool(data.get('faculty_id'))
        r = ForumReply(
            post_id=post_id,
            student_id=data.get('student_id'),
            faculty_id=data.get('faculty_id'),
            body=data.get('body', ''),
            replied_at=datetime.now().strftime('%d %b %Y %H:%M'),
            is_faculty=is_fac
        )
        db.session.add(r)
        db.session.commit()
        return jsonify({'status': 'success', 'reply_id': r.id}), 201

    replies = ForumReply.query.filter_by(post_id=post_id).order_by(ForumReply.id.asc()).all()
    result  = []
    for r in replies:
        author = 'Unknown'
        if r.student_id:
            s = db.session.get(Student, r.student_id)
            author = s.name if s else 'Student'
        elif r.faculty_id:
            f = db.session.get(Faculty, r.faculty_id)
            author = (f.name if f else 'Faculty') + ' (Faculty)'
        result.append({'id': r.id, 'body': r.body, 'replied_at': r.replied_at,
                       'author': author, 'is_faculty': r.is_faculty})
    return jsonify(result), 200

@app.route('/api/forum/posts/<int:post_id>', methods=['DELETE'])
def delete_forum_post(post_id):
    p = db.session.get(ForumPost, post_id)
    if not p:
        return jsonify({'message': 'Not found'}), 404
    db.session.delete(p)
    db.session.commit()
    return jsonify({'status': 'success'}), 200

# ═══════════════════════════════════════════════════════════════════════════════
# COURSE RATINGS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/ratings', methods=['GET', 'POST'])
def course_ratings(course_id):
    if request.method == 'POST':
        data = request.get_json()
        sid  = data.get('student_id')
        existing = CourseRating.query.filter_by(course_id=course_id, student_id=sid).first()
        if existing:
            existing.rating   = int(data.get('rating', existing.rating))
            existing.review   = data.get('review', existing.review)
            existing.rated_at = datetime.now().strftime('%d %b %Y')
        else:
            r = CourseRating(
                course_id=course_id, student_id=sid,
                rating=int(data.get('rating', 5)),
                review=data.get('review', ''),
                rated_at=datetime.now().strftime('%d %b %Y')
            )
            db.session.add(r)
        db.session.commit()
        return jsonify({'status': 'success'}), 201

    ratings = CourseRating.query.filter_by(course_id=course_id).all()
    result  = []
    for r in ratings:
        s = db.session.get(Student, r.student_id)
        result.append({
            'id': r.id, 'rating': r.rating, 'review': r.review,
            'student': s.name if s else 'Student', 'rated_at': r.rated_at
        })
    avg = round(sum(r.rating for r in ratings) / len(ratings), 1) if ratings else 0
    return jsonify({'ratings': result, 'average': avg, 'count': len(ratings)}), 200

# ═══════════════════════════════════════════════════════════════════════════════
# BOOKMARKS / WISHLIST
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/students/<int:student_id>/bookmarks', methods=['GET'])
def get_bookmarks(student_id):
    bookmarks = Bookmark.query.filter_by(student_id=student_id).all()
    courses   = [db.session.get(Course, b.course_id) for b in bookmarks]
    return jsonify([{
        'id': c.id, 'title': c.title, 'img': c.img,
        'instructor': c.instructor, 'price': c.price, 'category': c.category
    } for c in courses if c]), 200

@app.route('/api/students/<int:student_id>/bookmarks/<int:course_id>', methods=['POST', 'DELETE'])
def toggle_bookmark(student_id, course_id):
    existing = Bookmark.query.filter_by(student_id=student_id, course_id=course_id).first()
    if request.method == 'DELETE' or existing:
        if existing:
            db.session.delete(existing)
            db.session.commit()
            return jsonify({'status': 'removed'}), 200
        return jsonify({'message': 'Not bookmarked'}), 404
    db.session.add(Bookmark(student_id=student_id, course_id=course_id))
    db.session.commit()
    return jsonify({'status': 'added'}), 201

# ═══════════════════════════════════════════════════════════════════════════════
# ANNOUNCEMENTS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/announcements', methods=['GET', 'POST'])
def announcements(course_id):
    if request.method == 'POST':
        data = request.get_json()
        a = Announcement(
            course_id=course_id,
            faculty_id=data.get('faculty_id'),
            title=data.get('title', ''),
            body=data.get('body', ''),
            posted_at=datetime.now().strftime('%d %b %Y %H:%M')
        )
        db.session.add(a)
        db.session.commit()

        # ── EMAIL: notify enrolled students ──
        course   = db.session.get(Course, course_id)
        enrolled = Enrollment.query.filter_by(course_id=course_id, status='Paid').all()
        for enr in enrolled:
            student = db.session.get(Student, enr.student_id)
            if student:
                send_email(
                    student.email,
                    f"📢 New Announcement: {a.title}",
                    f"""
                    <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#fff8e1;padding:30px;border-radius:12px;">
                        <h2 style="color:#e65100;">📢 Course Announcement</h2>
                        <p>Hi <strong>{student.name}</strong>, there is a new announcement for <strong>{course.title if course else 'your course'}</strong>.</p>
                        <div style="background:#fff;border-radius:8px;padding:20px;margin:16px 0;border-left:4px solid #e65100;">
                            <h3 style="margin:0 0 8px;color:#333;">{a.title}</h3>
                            <p style="margin:0;color:#555;">{a.body}</p>
                        </div>
                        <p style="color:#888;font-size:0.85rem;">— NPTEL Elite Team</p>
                    </div>"""
                )
        return jsonify({'status': 'success', 'id': a.id}), 201

    anns = Announcement.query.filter_by(course_id=course_id).order_by(Announcement.id.desc()).all()
    return jsonify([{
        'id': a.id, 'title': a.title, 'body': a.body, 'posted_at': a.posted_at
    } for a in anns]), 200

@app.route('/api/announcements/<int:ann_id>', methods=['DELETE'])
def delete_announcement(ann_id):
    a = db.session.get(Announcement, ann_id)
    if not a:
        return jsonify({'message': 'Not found'}), 404
    db.session.delete(a)
    db.session.commit()
    return jsonify({'status': 'success'}), 200

# ═══════════════════════════════════════════════════════════════════════════════
# RESOURCE UPLOADS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/courses/<int:course_id>/resources', methods=['GET', 'POST'])
def course_resources(course_id):
    if request.method == 'POST':
        data = request.get_json()
        r = CourseResource(
            course_id=course_id,
            session_id=data.get('session_id'),
            faculty_id=data.get('faculty_id', 0),
            title=data.get('title', 'Resource'),
            resource_type=data.get('resource_type', 'link'),
            url=data.get('url', ''),
            uploaded_at=datetime.now().strftime('%d %b %Y')
        )
        db.session.add(r)
        db.session.commit()
        return jsonify({'status': 'success', 'id': r.id}), 201

    resources = CourseResource.query.filter_by(course_id=course_id).order_by(CourseResource.id.desc()).all()
    return jsonify([{
        'id':            res.id,
        'title':         res.title,
        'resource_type': res.resource_type,
        'url':           res.url,
        'uploaded_at':   res.uploaded_at,
        'session_id':    res.session_id
    } for res in resources]), 200

@app.route('/api/resources/<int:resource_id>', methods=['DELETE'])
def delete_resource(resource_id):
    r = db.session.get(CourseResource, resource_id)
    if not r:
        return jsonify({'message': 'Not found'}), 404
    db.session.delete(r)
    db.session.commit()
    return jsonify({'status': 'success'}), 200

# ═══════════════════════════════════════════════════════════════════════════════


# ================================================================================
# NEW FEATURE ADDITIONS
# ================================================================================

import random as _random, string as _string, io as _io, csv as _csv

try:
    from reportlab.lib.pagesizes import A4 as _A4, landscape as _landscape
    from reportlab.lib import colors as _colors
    from reportlab.lib.units import cm as _cm
    from reportlab.platypus import SimpleDocTemplate as _SDT, Paragraph as _Para, Spacer as _Spacer, HRFlowable as _HRF
    from reportlab.lib.styles import getSampleStyleSheet as _gss, ParagraphStyle as _PS
    from reportlab.lib.enums import TA_CENTER as _TAC
    _REPORTLAB_OK = True
except ImportError:
    _REPORTLAB_OK = False

CLAUDE_API_KEY = os.environ.get('CLAUDE_API_KEY', '')

class OTPStore(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    email      = db.Column(db.String(150), nullable=False)
    otp        = db.Column(db.String(10),  nullable=False)
    purpose    = db.Column(db.String(50),  default='reset')
    expires_at = db.Column(db.DateTime)
    used       = db.Column(db.Boolean, default=False)

class Attendance(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'),        nullable=False)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'),          nullable=False)
    session_id = db.Column(db.Integer, db.ForeignKey('class_session.id'),   nullable=True)
    status     = db.Column(db.String(20), default='present')
    marked_at  = db.Column(db.String(50))

class Notification(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    title      = db.Column(db.String(300), nullable=False)
    body       = db.Column(db.Text)
    is_read    = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.String(50))
    ntype      = db.Column(db.String(50), default='info')

class Badge(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'),  nullable=False)
    badge_type = db.Column(db.String(50), default='completion')
    earned_at  = db.Column(db.String(50))

class VideoProgress(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    student_id  = db.Column(db.Integer, db.ForeignKey('student.id'),       nullable=False)
    session_id  = db.Column(db.Integer, db.ForeignKey('class_session.id'), nullable=False)
    watched_pct = db.Column(db.Integer, default=0)
    completed   = db.Column(db.Boolean, default=False)
    updated_at  = db.Column(db.String(50))

class Referral(db.Model):
    id            = db.Column(db.Integer, primary_key=True)
    referrer_id   = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    referral_code = db.Column(db.String(20), unique=True, nullable=False)
    used_by       = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=True)
    discount_pct  = db.Column(db.Integer, default=10)
    used_at       = db.Column(db.String(50))

def push_notification(student_id, title, body='', ntype='info'):
    try:
        n = Notification(student_id=student_id, title=title, body=body,
                         is_read=False, ntype=ntype,
                         created_at=datetime.now().strftime('%d %b %Y %H:%M'))
        db.session.add(n)
        db.session.commit()
    except Exception as e:
        print(f"[NOTIFY] {e}")

def check_and_award_completion(student_id, course_id):
    enr = Enrollment.query.filter_by(student_id=student_id, course_id=course_id, status='Paid').first()
    if not enr or enr.progress < 100: return
    if Badge.query.filter_by(student_id=student_id, course_id=course_id, badge_type='completion').first(): return
    b = Badge(student_id=student_id, course_id=course_id, badge_type='completion',
              earned_at=datetime.now().strftime('%d %b %Y'))
    db.session.add(b)
    db.session.commit()
    c = db.session.get(Course, course_id)
    push_notification(student_id, f"\U0001f3c6 Badge Earned: {c.title if c else 'Course'} Completed!",
                       "Congratulations! Download your certificate now.", 'badge')

@app.route('/api/otp/send', methods=['POST'])
def send_otp():
    data = request.get_json()
    email = data.get('email','').strip().lower()
    purpose = data.get('purpose','reset')
    student = Student.query.filter_by(email=email).first()
    if not student and purpose == 'reset':
        return jsonify({'message': 'No account found'}), 404
    otp = ''.join(_random.choices(_string.digits, k=6))
    expires = datetime.utcnow() + timedelta(minutes=10)
    OTPStore.query.filter_by(email=email, purpose=purpose, used=False).delete()
    db.session.add(OTPStore(email=email, otp=otp, purpose=purpose, expires_at=expires))
    db.session.commit()
    html = f"<div style='font-family:sans-serif;padding:30px'><h2>Your OTP</h2><div style='font-size:2rem;font-weight:700;letter-spacing:8px;padding:20px;background:#0056b3;color:#fff;border-radius:10px;text-align:center;margin:16px 0'>{otp}</div><p>Valid for 10 minutes.</p></div>"
    send_email(email, 'NPTEL Elite OTP', html)
    return jsonify({'status':'success','message':'OTP sent'}), 200

@app.route('/api/otp/verify', methods=['POST'])
def verify_otp():
    data = request.get_json()
    email = data.get('email','').strip().lower()
    otp_in = data.get('otp','').strip()
    purpose = data.get('purpose','reset')
    new_pass = data.get('new_password')
    rec = OTPStore.query.filter_by(email=email, otp=otp_in, purpose=purpose, used=False).order_by(OTPStore.id.desc()).first()
    if not rec: return jsonify({'message':'Invalid OTP'}), 400
    if rec.expires_at < datetime.utcnow(): return jsonify({'message':'OTP expired'}), 400
    rec.used = True
    db.session.commit()
    if purpose == 'reset' and new_pass:
        s = Student.query.filter_by(email=email).first()
        if s: s.password = generate_password_hash(new_pass); db.session.commit()
        return jsonify({'status':'success','message':'Password reset'}), 200
    if purpose == '2fa':
        s = Student.query.filter_by(email=email).first()
        if s:
            token = make_token({'id':s.id,'role':'student','name':s.name})
            return jsonify({'status':'success','verified':True,'student_id':s.id,'name':s.name,'profile_img':s.profile_img,'token':token}), 200
    return jsonify({'status':'success','verified':True}), 200

@app.route('/api/otp/reset-password', methods=['POST'])
def reset_password_direct():
    data = request.get_json()
    s = Student.query.filter_by(email=data.get('email','').strip().lower()).first()
    if not s: return jsonify({'message':'Not found'}), 404
    s.password = generate_password_hash(data.get('new_password',''))
    db.session.commit()
    return jsonify({'status':'success'}), 200

@app.route('/api/students/<int:student_id>/profile', methods=['GET','PUT'])
def student_profile(student_id):
    s = db.session.get(Student, student_id)
    if not s: return jsonify({'message':'Not found'}), 404
    if request.method == 'GET':
        enrs = Enrollment.query.filter_by(student_id=student_id, status='Paid').all()
        badges = Badge.query.filter_by(student_id=student_id).all()
        score = sum(r.score or 0 for r in QuizResponse.query.filter_by(student_id=student_id, status='evaluated').all())
        ref = Referral.query.filter_by(referrer_id=student_id).first()
        return jsonify({'id':s.id,'name':s.name,'email':s.email,'profile_img':s.profile_img,
                        'twofa_enabled':s.twofa_enabled or False,
                        'referral_code':ref.referral_code if ref else None,
                        'enrolled_courses':len(enrs),'badges_earned':len(badges),'total_quiz_score':score,
                        'badges':[{'course_id':b.course_id,'type':b.badge_type,'date':b.earned_at} for b in badges]}), 200
    data = request.get_json()
    if data.get('name'): s.name = data['name'].strip()
    if data.get('profile_img'): s.profile_img = data['profile_img'].strip()
    if data.get('new_password'):
        if not data.get('current_password'): return jsonify({'message':'Current password required'}), 400
        if not check_password_hash(s.password, data['current_password']): return jsonify({'message':'Wrong current password'}), 400
        s.password = generate_password_hash(data['new_password'])
    if 'twofa_enabled' in data:
        s.twofa_enabled = bool(data['twofa_enabled'])
    db.session.commit()
    return jsonify({'status':'success','name':s.name,'profile_img':s.profile_img}), 200

@app.route('/api/students/<int:student_id>/progress', methods=['GET'])
def get_student_progress(student_id):
    enrs = Enrollment.query.filter_by(student_id=student_id, status='Paid').all()
    result = []
    for enr in enrs:
        c = db.session.get(Course, enr.course_id)
        badge = Badge.query.filter_by(student_id=student_id, course_id=enr.course_id, badge_type='completion').first()
        result.append({'course_id':enr.course_id,'course_title':c.title if c else 'Unknown',
                       'course_img':c.img if c else '','progress':enr.progress,
                       'badge_earned':bool(badge),'badge_date':badge.earned_at if badge else None})
    return jsonify(result), 200

@app.route('/api/students/<int:student_id>/notifications', methods=['GET'])
def get_notifications(student_id):
    notes = Notification.query.filter_by(student_id=student_id).order_by(Notification.id.desc()).limit(50).all()
    return jsonify([{'id':n.id,'title':n.title,'body':n.body,'is_read':n.is_read,'created_at':n.created_at,'ntype':n.ntype} for n in notes]), 200

@app.route('/api/students/<int:student_id>/notifications/unread-count', methods=['GET'])
def unread_count(student_id):
    return jsonify({'count':Notification.query.filter_by(student_id=student_id, is_read=False).count()}), 200

@app.route('/api/notifications/<int:notif_id>/read', methods=['POST'])
def mark_notification_read(notif_id):
    n = db.session.get(Notification, notif_id)
    if n: n.is_read=True; db.session.commit()
    return jsonify({'status':'success'}), 200

@app.route('/api/students/<int:student_id>/notifications/read-all', methods=['POST'])
def mark_all_read(student_id):
    Notification.query.filter_by(student_id=student_id, is_read=False).update({'is_read':True})
    db.session.commit()
    return jsonify({'status':'success'}), 200

@app.route('/api/students/<int:student_id>/badges', methods=['GET'])
def get_badges(student_id):
    badges = Badge.query.filter_by(student_id=student_id).all()
    result = []
    for b in badges:
        c = db.session.get(Course, b.course_id)
        result.append({'id':b.id,'course_id':b.course_id,'course_title':c.title if c else 'Unknown',
                       'course_img':c.img if c else '','badge_type':b.badge_type,'earned_at':b.earned_at})
    return jsonify(result), 200

@app.route('/api/students/<int:student_id>/courses/<int:course_id>/complete', methods=['POST'])
def mark_course_complete(student_id, course_id):
    enr = Enrollment.query.filter_by(student_id=student_id, course_id=course_id, status='Paid').first()
    if not enr: return jsonify({'message':'Enrollment not found'}), 404
    enr.progress = 100; db.session.commit()
    check_and_award_completion(student_id, course_id)
    return jsonify({'status':'success','progress':100}), 200

@app.route('/api/courses/<int:course_id>/attendance', methods=['POST'])
def mark_attendance(course_id):
    data = request.get_json()
    session_id = data.get('session_id')
    for rec in data.get('records',[]):
        sid = rec.get('student_id'); status = rec.get('status','present')
        ex = Attendance.query.filter_by(student_id=sid, course_id=course_id, session_id=session_id).first()
        if ex: ex.status=status; ex.marked_at=datetime.now().strftime('%d %b %Y %H:%M')
        else: db.session.add(Attendance(student_id=sid, course_id=course_id, session_id=session_id, status=status, marked_at=datetime.now().strftime('%d %b %Y %H:%M')))
        if status=='present': push_notification(sid,'\u2705 Attendance Marked','Your attendance has been recorded.')
    db.session.commit()
    return jsonify({'status':'success'}), 200

@app.route('/api/students/<int:student_id>/attendance/<int:course_id>', methods=['GET'])
def student_attendance(student_id, course_id):
    recs = Attendance.query.filter_by(student_id=student_id, course_id=course_id).all()
    total = len(recs); present = sum(1 for r in recs if r.status=='present')
    return jsonify({'total_classes':total,'present':present,'absent':total-present,
                    'percentage':round((present/total*100) if total else 0,1),
                    'records':[{'session_id':r.session_id,'status':r.status,'marked_at':r.marked_at} for r in recs]}), 200

@app.route('/api/courses/<int:course_id>/attendance/report', methods=['GET'])
def course_attendance_report(course_id):
    report = []
    for enr in Enrollment.query.filter_by(course_id=course_id, status='Paid').all():
        s = db.session.get(Student, enr.student_id)
        recs = Attendance.query.filter_by(student_id=s.id, course_id=course_id).all()
        total = len(recs); present = sum(1 for r in recs if r.status=='present')
        report.append({'student_id':s.id,'name':s.name,'email':s.email,'profile_img':s.profile_img,
                        'total':total,'present':present,'absent':total-present,
                        'percentage':round((present/total*100) if total else 0,1)})
    return jsonify(report), 200

@app.route('/api/faculty/<int:faculty_id>/analytics', methods=['GET'])
def faculty_analytics(faculty_id):
    faculty = db.session.get(Faculty, faculty_id)
    if not faculty: return jsonify({'message':'Not found'}), 404
    data = []
    for c in Course.query.filter_by(instructor=faculty.name).all():
        enrs = Enrollment.query.filter_by(course_id=c.id, status='Paid').all()
        n = len(enrs)
        scores = [r.score for qz in Quiz.query.filter_by(course_id=c.id).all()
                  for r in QuizResponse.query.filter_by(quiz_id=qz.id, status='evaluated').all() if r.score is not None]
        avg = round(sum(scores)/len(scores),1) if scores else 0
        sub = sum(1 for enr in enrs if Assignment.query.filter_by(student_id=enr.student_id, course_id=c.id).first())
        prog = {'0-25':0,'26-50':0,'51-75':0,'76-100':0}
        for enr in enrs:
            p = enr.progress
            if p<=25: prog['0-25']+=1
            elif p<=50: prog['26-50']+=1
            elif p<=75: prog['51-75']+=1
            else: prog['76-100']+=1
        data.append({'course_id':c.id,'course_title':c.title,'enrolled_students':n,'avg_quiz_score':avg,
                     'assignment_completion_rate':round((sub/n*100) if n else 0,1),
                     'progress_distribution':prog,'revenue':c.price*n})
    return jsonify({'faculty':{'id':faculty.id,'name':faculty.name,'department':faculty.department},'courses':data,
                    'totals':{'total_students':sum(d['enrolled_students'] for d in data),
                               'total_revenue':sum(d['revenue'] for d in data),'courses_count':len(data)}}), 200

@app.route('/api/video-progress', methods=['POST'])
def update_video_progress():
    data = request.get_json()
    sid = data.get('student_id'); sess = data.get('session_id'); pct = int(data.get('watched_pct',0))
    vp = VideoProgress.query.filter_by(student_id=sid, session_id=sess).first()
    if vp: vp.watched_pct=max(vp.watched_pct,pct); vp.updated_at=datetime.now().strftime('%d %b %Y %H:%M')
    else: vp=VideoProgress(student_id=sid,session_id=sess,watched_pct=pct,updated_at=datetime.now().strftime('%d %b %Y %H:%M')); db.session.add(vp)
    if pct>=90 and not vp.completed:
        vp.completed=True
        session_obj = db.session.get(ClassSession, sess)
        if session_obj:
            total = ClassSession.query.filter_by(course_id=session_obj.course_id).count()
            watched = VideoProgress.query.filter_by(student_id=sid,completed=True).join(ClassSession,VideoProgress.session_id==ClassSession.id).filter(ClassSession.course_id==session_obj.course_id).count()+1
            new_pct = min(100,round(watched/total*100)) if total else 0
            enr = Enrollment.query.filter_by(student_id=sid,course_id=session_obj.course_id,status='Paid').first()
            if enr: enr.progress=max(enr.progress,new_pct); db.session.commit()
            if enr and enr.progress>=100: check_and_award_completion(sid,session_obj.course_id)
    db.session.commit()
    return jsonify({'status':'success','completed':vp.completed,'watched_pct':vp.watched_pct}), 200

@app.route('/api/students/<int:student_id>/video-progress/<int:session_id>', methods=['GET'])
def get_video_progress(student_id, session_id):
    vp = VideoProgress.query.filter_by(student_id=student_id,session_id=session_id).first()
    return jsonify({'watched_pct':vp.watched_pct if vp else 0,'completed':vp.completed if vp else False}), 200

@app.route('/api/courses/<int:course_id>/reviews-summary', methods=['GET'])
def reviews_summary(course_id):
    ratings = CourseRating.query.filter_by(course_id=course_id).all()
    if not ratings: return jsonify({'average':0,'count':0,'distribution':{}}), 200
    dist = {1:0,2:0,3:0,4:0,5:0}
    for r in ratings: dist[r.rating]=dist.get(r.rating,0)+1
    avg = round(sum(r.rating for r in ratings)/len(ratings),1)
    preview = []
    for r in sorted(ratings, key=lambda x:x.id, reverse=True)[:5]:
        s = db.session.get(Student, r.student_id)
        preview.append({'name':s.name if s else 'Student','rating':r.rating,'review':r.review,'date':r.rated_at})
    return jsonify({'average':avg,'count':len(ratings),'distribution':dist,'recent_reviews':preview}), 200

@app.route('/api/students/<int:student_id>/referral', methods=['GET'])
def student_referral(student_id):
    ref = Referral.query.filter_by(referrer_id=student_id).first()
    if not ref:
        code = ''.join(_random.choices(_string.ascii_uppercase+_string.digits,k=8))
        ref = Referral(referrer_id=student_id,referral_code=code); db.session.add(ref); db.session.commit()
    uses = Referral.query.filter_by(referrer_id=student_id).filter(Referral.used_by!=None).count()
    return jsonify({'referral_code':ref.referral_code,'discount_pct':ref.discount_pct,'times_used':uses}), 200

@app.route('/api/referral/validate', methods=['POST'])
def validate_referral():
    code = request.get_json().get('code','').strip().upper()
    ref = Referral.query.filter_by(referral_code=code).first()
    if not ref: return jsonify({'valid':False,'message':'Invalid code'}), 400
    return jsonify({'valid':True,'discount_pct':ref.discount_pct,'referrer_id':ref.referrer_id}), 200

@app.route('/api/referral/apply', methods=['POST'])
def apply_referral():
    data = request.get_json(); code = data.get('code','').strip().upper(); uid = data.get('student_id')
    ref = Referral.query.filter_by(referral_code=code).first()
    if not ref: return jsonify({'message':'Invalid code'}), 400
    if ref.used_by: return jsonify({'message':'Code already used'}), 400
    if ref.referrer_id==uid: return jsonify({'message':'Cannot use own code'}), 400
    ref.used_by=uid; ref.used_at=datetime.now().strftime('%d %b %Y'); db.session.commit()
    push_notification(ref.referrer_id,'\U0001f389 Referral Used!','Someone signed up using your referral code!')
    return jsonify({'status':'success','discount_pct':ref.discount_pct}), 200

@app.route('/api/chatbot', methods=['POST'])
def chatbot():
    import requests as _req
    data = request.get_json()
    if not CLAUDE_API_KEY:
        return jsonify({'reply':"Hi! I'm your NPTEL Elite AI assistant. Set CLAUDE_API_KEY to enable full AI. Ask me anything!"}), 200
    system = "You are a helpful academic assistant for NPTEL Elite. Help students with course concepts, study tips, and quiz preparation. Be concise and friendly."
    try:
        resp = _req.post('https://api.anthropic.com/v1/messages',
            headers={'x-api-key':CLAUDE_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},
            json={'model':'claude-haiku-4-5-20251001','max_tokens':500,'system':system,'messages':data.get('messages',[])},
            timeout=20)
        result = resp.json()
        reply = result['content'][0]['text'] if result.get('content') else 'Sorry, could not respond.'
        return jsonify({'reply':reply}), 200
    except Exception as e:
        return jsonify({'reply':f'AI temporarily unavailable. ({e})'}), 200

@app.route('/api/admin/export/revenue', methods=['GET'])
def export_revenue_csv():
    output = _io.StringIO()
    w = _csv.writer(output)
    w.writerow(['ID','Student','Email','Course','Category','Amount','Paid At'])
    for enr in Enrollment.query.filter_by(status='Paid').all():
        s=db.session.get(Student, enr.student_id); c=db.session.get(Course, enr.course_id)
        w.writerow([enr.id,s.name if s else '',s.email if s else '',c.title if c else '',c.category if c else '',c.price if c else 0,enr.paid_at or ''])
    output.seek(0)
    buf = _io.BytesIO(output.getvalue().encode('utf-8-sig'))
    return send_file(buf,as_attachment=True,download_name='Revenue_Report.csv',mimetype='text/csv')

@app.route('/api/admin/export/students', methods=['GET'])
def export_students_csv():
    output = _io.StringIO()
    w = _csv.writer(output)
    w.writerow(['ID','Name','Email','Courses','Total Spent'])
    for s in Student.query.filter_by(role='student').all():
        paid = Enrollment.query.filter_by(student_id=s.id,status='Paid').all()
        total = sum(db.session.get(Course, e.course_id).price for e in paid if db.session.get(Course, e.course_id))
        titles = ' | '.join(db.session.get(Course, e.course_id).title for e in paid if db.session.get(Course, e.course_id))
        w.writerow([s.id,s.name,s.email,titles,total])
    output.seek(0)
    buf = _io.BytesIO(output.getvalue().encode('utf-8-sig'))
    return send_file(buf,as_attachment=True,download_name='Students_Report.csv',mimetype='text/csv')

@app.route('/api/certificate/<int:student_id>/<int:course_id>', methods=['GET'])
def generate_certificate(student_id, course_id):
    s = db.session.get(Student, student_id); c = db.session.get(Course, course_id)
    enr = Enrollment.query.filter_by(student_id=student_id,course_id=course_id,status='Paid').first()
    if not s or not c or not enr: return jsonify({'message':'No paid enrollment found'}), 404
    date_str = datetime.now().strftime('%d %B %Y')
    cert_id  = f"NPTEL-{student_id:04d}-{course_id:04d}"
    if _REPORTLAB_OK:
        buf = _io.BytesIO()
        doc = _SDT(buf,pagesize=_landscape(_A4),leftMargin=2*_cm,rightMargin=2*_cm,topMargin=1.5*_cm,bottomMargin=1.5*_cm)
        styles = _gss()
        center = _PS('center',parent=styles['Normal'],alignment=_TAC,leading=20)
        big    = _PS('big',parent=center,fontSize=36,fontName='Helvetica-Bold',textColor=_colors.HexColor('#1a237e'),spaceAfter=6)
        sub    = _PS('sub',parent=center,fontSize=13,fontName='Helvetica',textColor=_colors.HexColor('#555555'))
        name_s = _PS('name',parent=center,fontSize=28,fontName='Helvetica-BoldOblique',textColor=_colors.HexColor('#0056b3'),spaceAfter=8)
        small  = _PS('small',parent=center,fontSize=9,textColor=_colors.HexColor('#888888'))
        story  = [_Spacer(1,.3*_cm),_Para("NPTEL ELITE ACADEMY",big),
                  _Para("Certificate of Completion",_PS('cert',parent=center,fontSize=18,fontName='Helvetica',textColor=_colors.HexColor('#0056b3'))),
                  _Spacer(1,.5*_cm),_HRF(width="80%",thickness=2,color=_colors.HexColor('#0056b3'),spaceAfter=14),
                  _Para("This is to certify that",sub),_Spacer(1,.4*_cm),
                  _Para(s.name.upper(),name_s),_Spacer(1,.3*_cm),
                  _Para("has successfully completed the course",sub),_Spacer(1,.4*_cm),
                  _Para(f"<b>{c.title}</b>",_PS('ct',parent=center,fontSize=22,fontName='Helvetica-Bold',textColor=_colors.HexColor('#1a237e'))),
                  _Spacer(1,.2*_cm),_Para(f"Instructor: {c.instructor}",sub),_Spacer(1,.5*_cm),
                  _HRF(width="80%",thickness=1,color=_colors.HexColor('#cccccc'),spaceAfter=10),
                  _Para(f"Issued: {date_str} | ID: {cert_id}",small),_Spacer(1,.5*_cm),
                  _Para("Prof. Director, NPTEL Elite Academy",sub),
                  _Para("_________________________________",sub),_Para("Authorised Signatory",small)]
        doc.build(story); buf.seek(0)
        return send_file(buf,as_attachment=True,download_name=f"Cert_{s.name.replace(' ','_')}.pdf",mimetype='application/pdf')
    html = f"""<!DOCTYPE html><html><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;1,400&family=Lato&display=swap" rel="stylesheet">
<style>body{{font-family:Lato,sans-serif;background:#f0f4ff;display:flex;justify-content:center;align-items:center;min-height:100vh;}}
.cert{{width:900px;min-height:620px;background:#fff;border:12px solid #1a237e;border-radius:12px;padding:60px;text-align:center;position:relative;box-shadow:0 20px 60px rgba(0,0,0,.15);}}
.cert::before{{content:'';position:absolute;inset:18px;border:2px solid #b0bec5;border-radius:6px;}}
h1{{font-family:'Playfair Display',serif;color:#1a237e;font-size:2.8rem;}}
.name{{font-family:'Playfair Display',serif;font-style:italic;color:#0056b3;font-size:2.6rem;margin:18px 0;}}
.course{{font-family:'Playfair Display',serif;color:#1a237e;font-size:1.8rem;font-weight:700;margin:12px 0;}}
hr{{border:none;border-top:2px solid #1a237e;width:60%;margin:20px auto;}}
.footer{{margin-top:40px;display:flex;justify-content:space-around;}}
.sig-line{{border-top:1px solid #333;width:180px;margin:0 auto 6px;}}
@media print{{body{{background:#fff;}}.cert{{box-shadow:none;}}}}
</style></head>
<body><div class="cert">
<h1>NPTEL ELITE ACADEMY</h1><p style="color:#0056b3;font-size:1.1rem;letter-spacing:3px">CERTIFICATE OF COMPLETION</p>
<hr><p>This is to certify that</p><p class="name">{s.name}</p>
<p>has successfully completed the course</p><p class="course">{c.title}</p>
<p>Instructor: {c.instructor}</p><hr>
<div class="footer">
<div><div class="sig-line"></div><p>Prof. Director</p><small>NPTEL Elite Academy</small></div>
<div><div class="sig-line"></div><p>{c.instructor}</p><small>Course Instructor</small></div>
</div>
<p style="font-size:.75rem;color:#aaa;margin-top:20px">Date: {date_str} | ID: {cert_id}</p>
<br><button onclick="window.print()" style="padding:10px 28px;background:#0056b3;color:#fff;border:none;border-radius:8px;cursor:pointer">Print / Save PDF</button>
</div></body></html>"""
    return html, 200, {'Content-Type':'text/html'}


# ═══════════════════════════════════════════════════════════════════════════════
# FEATURE: LEARNING STREAKS
# ═══════════════════════════════════════════════════════════════════════════════

class LearningStreak(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    student_id  = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False, unique=True)
    current     = db.Column(db.Integer, default=0)   # current streak days
    longest     = db.Column(db.Integer, default=0)   # longest streak ever
    last_active = db.Column(db.String(20))            # date string YYYY-MM-DD
    total_days  = db.Column(db.Integer, default=0)   # total active days

@app.route('/api/students/<int:student_id>/streak', methods=['GET', 'POST'])
def learning_streak(student_id):
    today = datetime.now().strftime('%Y-%m-%d')
    streak = LearningStreak.query.filter_by(student_id=student_id).first()

    if request.method == 'GET':
        if not streak:
            return jsonify({'current': 0, 'longest': 0, 'total_days': 0, 'last_active': None}), 200
        return jsonify({'current': streak.current, 'longest': streak.longest,
                        'total_days': streak.total_days, 'last_active': streak.last_active}), 200

    # POST — record today's activity
    if not Student.query.filter_by(id=student_id).first():
        return jsonify({'current': 0, 'longest': 0, 'total_days': 0, 'already_logged': False}), 200
    if not streak:
        streak = LearningStreak(student_id=student_id, current=1, longest=1,
                                total_days=1, last_active=today)
        db.session.add(streak)
    else:
        if streak.last_active == today:
            # Already logged today
            return jsonify({'current': streak.current, 'longest': streak.longest,
                            'total_days': streak.total_days, 'already_logged': True}), 200
        yesterday = (datetime.now() - timedelta(days=1)).strftime('%Y-%m-%d')
        if streak.last_active == yesterday:
            streak.current += 1  # Extend streak
        else:
            streak.current = 1   # Streak broken, reset
        streak.longest     = max(streak.longest, streak.current)
        streak.total_days  = (streak.total_days or 0) + 1
        streak.last_active = today

    db.session.commit()
    # Award notification for milestones
    if streak.current in [3, 7, 14, 30, 60, 100]:
        push_notification(student_id,
            f"🔥 {streak.current}-Day Streak!",
            f"Amazing! You've been learning for {streak.current} days in a row. Keep it up!",
            ntype='info')
    return jsonify({'current': streak.current, 'longest': streak.longest,
                    'total_days': streak.total_days, 'already_logged': False}), 200


# ═══════════════════════════════════════════════════════════════════════════════
# FEATURE: COUPON CODES
# ═══════════════════════════════════════════════════════════════════════════════

class CouponCode(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    code         = db.Column(db.String(30), unique=True, nullable=False)
    discount_pct = db.Column(db.Integer, default=10)    # percentage discount
    max_uses     = db.Column(db.Integer, default=100)
    used_count   = db.Column(db.Integer, default=0)
    valid_until  = db.Column(db.String(20))              # YYYY-MM-DD
    is_active    = db.Column(db.Boolean, default=True)
    created_at   = db.Column(db.String(50))

@app.route('/api/coupons/validate', methods=['POST'])
def validate_coupon():
    data    = request.get_json()
    code    = data.get('code', '').strip().upper()
    coupon  = CouponCode.query.filter_by(code=code, is_active=True).first()
    if not coupon:
        return jsonify({'valid': False, 'message': 'Invalid or expired coupon code'}), 400
    if coupon.used_count >= coupon.max_uses:
        return jsonify({'valid': False, 'message': 'This coupon has reached its usage limit'}), 400
    if coupon.valid_until:
        today = datetime.now().strftime('%Y-%m-%d')
        if coupon.valid_until < today:
            return jsonify({'valid': False, 'message': 'This coupon has expired'}), 400
    return jsonify({'valid': True, 'discount_pct': coupon.discount_pct,
                    'code': coupon.code, 'message': f'{coupon.discount_pct}% discount applied!'}), 200

@app.route('/api/coupons/apply', methods=['POST'])
def apply_coupon():
    data   = request.get_json()
    code   = data.get('code', '').strip().upper()
    coupon = CouponCode.query.filter_by(code=code, is_active=True).first()
    if not coupon or coupon.used_count >= coupon.max_uses:
        return jsonify({'valid': False, 'message': 'Invalid coupon'}), 400
    coupon.used_count += 1
    db.session.commit()
    return jsonify({'valid': True, 'discount_pct': coupon.discount_pct}), 200

# Admin: manage coupons
@app.route('/api/admin/coupons', methods=['GET', 'POST'])
def admin_coupons():
    if request.method == 'POST':
        data = request.get_json()
        code = data.get('code', '').strip().upper()
        if not code:
            return jsonify({'message': 'Coupon code is required'}), 400
        if CouponCode.query.filter_by(code=code).first():
            return jsonify({'message': 'Code already exists'}), 400
        c = CouponCode(
            code=code,
            discount_pct=int(data.get('discount_pct', 10)),
            max_uses=int(data.get('max_uses', 100)),
            valid_until=data.get('valid_until', ''),
            is_active=True,
            created_at=datetime.now().strftime('%d %b %Y')
        )
        db.session.add(c)
        db.session.commit()
        return jsonify({'status': 'success', 'id': c.id}), 201
    coupons = CouponCode.query.order_by(CouponCode.id.desc()).all()
    return jsonify([{
        'id': c.id, 'code': c.code, 'discount_pct': c.discount_pct,
        'max_uses': c.max_uses, 'used_count': c.used_count,
        'valid_until': c.valid_until, 'is_active': c.is_active, 'created_at': c.created_at
    } for c in coupons]), 200

@app.route('/api/admin/coupons/<int:coupon_id>', methods=['PUT', 'DELETE'])
def admin_coupon_detail(coupon_id):
    c = db.session.get(CouponCode, coupon_id)
    if not c:
        return jsonify({'message': 'Coupon not found'}), 404
    if request.method == 'DELETE':
        db.session.delete(c)
        db.session.commit()
        return jsonify({'status': 'success'}), 200
    data = request.get_json()
    c.is_active    = data.get('is_active', c.is_active)
    c.discount_pct = int(data.get('discount_pct', c.discount_pct))
    c.max_uses     = int(data.get('max_uses', c.max_uses))
    c.valid_until  = data.get('valid_until', c.valid_until)
    db.session.commit()
    return jsonify({'status': 'success'}), 200

if __name__ == '__main__':
    app.run(debug=True, port=5000)

# ── Leaderboard ────────────────────────────────────────────────────────────────
@app.route('/api/courses/<int:course_id>/leaderboard', methods=['GET'])
def course_leaderboard(course_id):
    enrolled = Enrollment.query.filter_by(course_id=course_id, status='Paid').all()
    board = []
    for enr in enrolled:
        s = db.session.get(Student, enr.student_id)
        if not s: continue
        quizzes = Quiz.query.filter_by(course_id=course_id).all()
        total_score = 0
        for qz in quizzes:
            responses = QuizResponse.query.filter_by(quiz_id=qz.id, student_id=s.id, status='evaluated').all()
            total_score += sum(r.score or 0 for r in responses)
        board.append({'student_id': s.id, 'name': s.name, 'profile_img': s.profile_img,
                      'total_score': total_score, 'progress': enr.progress})
    board.sort(key=lambda x: x['total_score'], reverse=True)
    for i, row in enumerate(board): row['rank'] = i + 1
    return jsonify(board), 200

# ── Quiz leaderboard across all courses ────────────────────────────────────────
@app.route('/api/leaderboard/global', methods=['GET'])
def global_leaderboard():
    students = Student.query.filter_by(role='student').all()
    board = []
    for s in students:
        total = sum(r.score or 0 for r in QuizResponse.query.filter_by(student_id=s.id, status='evaluated').all())
        paid  = Enrollment.query.filter_by(student_id=s.id, status='Paid').count()
        if paid: board.append({'student_id': s.id, 'name': s.name, 'profile_img': s.profile_img,
                                'total_score': total, 'courses_enrolled': paid})
    board.sort(key=lambda x: x['total_score'], reverse=True)
    for i, row in enumerate(board): row['rank'] = i + 1
    return jsonify(board[:20]), 200

# ── Waitlist ───────────────────────────────────────────────────────────────────
@app.route('/api/courses/<int:course_id>/waitlist', methods=['GET', 'POST', 'DELETE'])
def course_waitlist(course_id):
    if request.method == 'GET':
        wl = Waitlist.query.filter_by(course_id=course_id).all()
        return jsonify([{'student_id': w.student_id, 'joined_at': w.joined_at,
                         'name': db.session.get(Student, w.student_id).name if db.session.get(Student, w.student_id) else ''}
                        for w in wl]), 200
    data = request.get_json()
    sid  = data.get('student_id')
    if request.method == 'DELETE':
        w = Waitlist.query.filter_by(student_id=sid, course_id=course_id).first()
        if w: db.session.delete(w); db.session.commit()
        return jsonify({'status': 'removed'}), 200
    if Waitlist.query.filter_by(student_id=sid, course_id=course_id).first():
        return jsonify({'message': 'Already on waitlist'}), 400
    db.session.add(Waitlist(student_id=sid, course_id=course_id,
                            joined_at=datetime.now().strftime('%d %b %Y')))
    db.session.commit()
    return jsonify({'status': 'added'}), 201

# ── Admin Revenue Export CSV ───────────────────────────────────────────────────
@app.route('/api/admin/revenue-export', methods=['GET'])
def revenue_export():
    import csv, io
    enrollments = Enrollment.query.filter_by(status='Paid').all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Enrollment ID','Student Name','Student Email','Course','Price (INR)','Paid At','Payment ID'])
    for enr in enrollments:
        s = db.session.get(Student, enr.student_id)
        c = db.session.get(Course, enr.course_id)
        writer.writerow([enr.id, s.name if s else '', s.email if s else '',
                         c.title if c else '', c.price if c else '',
                         enr.paid_at or '', enr.razorpay_payment or 'MANUAL'])
    output.seek(0)
    from flask import make_response
    resp = make_response(output.getvalue())
    resp.headers['Content-Type'] = 'text/csv'
    resp.headers['Content-Disposition'] = 'attachment; filename=revenue_report.csv'
    return resp

# ── Admin Bulk Email ───────────────────────────────────────────────────────────
@app.route('/api/admin/bulk-email', methods=['POST'])
def bulk_email():
    data    = request.get_json()
    subject = data.get('subject', 'NPTEL Elite Announcement')
    body    = data.get('body', '')
    role    = data.get('role', 'student')
    students = Student.query.filter_by(role=role).all()
    count = 0
    for s in students:
        send_email(s.email, subject,
                   f"<div style='font-family:sans-serif;padding:24px'><h2>{subject}</h2><p>Hi {s.name},</p><p>{body}</p><p style='color:#888;font-size:.85rem;margin-top:20px'>— NPTEL Elite Team</p></div>")
        count += 1
    return jsonify({'status': 'success', 'sent': count}), 200



# ── Quiz on Course Cards (all quizzes for enrolled student) ────────────────────
@app.route('/api/students/<int:student_id>/all-quizzes', methods=['GET'])
def all_student_quizzes(student_id):
    """Return all quizzes across all courses a student is enrolled in."""
    enrolled = Enrollment.query.filter_by(student_id=student_id, status='Paid').all()
    result = []
    for enr in enrolled:
        c = db.session.get(Course, enr.course_id)
        if not c: continue
        quizzes = Quiz.query.filter_by(course_id=enr.course_id).all()
        for qz in quizzes:
            resp = QuizResponse.query.filter_by(quiz_id=qz.id, student_id=student_id).first()
            result.append({
                'quiz_id': qz.id, 'quiz_title': qz.title, 'description': qz.description,
                'course_id': c.id, 'course_title': c.title, 'course_img': c.img,
                'question_count': len(qz.questions), 'created_at': qz.created_at,
                'submitted': bool(resp), 'status': resp.status if resp else 'pending'
            })
    return jsonify(result), 200

# ── Anthropic AI Proxy (avoids CORS & hides API key from frontend) ─────────────
@app.route('/api/ai/chat', methods=['POST'])
def ai_chat_proxy():
    """Proxy requests to Anthropic API so the key stays server-side."""
    ANTHROPIC_API_KEY = os.environ.get('ANTHROPIC_API_KEY', '')
    if not ANTHROPIC_API_KEY:
        return jsonify({'error': {'message': 'AI service not configured. Set ANTHROPIC_API_KEY env var.'}}), 503

    data = request.get_json()
    if not data:
        return jsonify({'error': {'message': 'Invalid request body.'}}), 400

    try:
        resp = http_requests.post(
            'https://api.anthropic.com/v1/messages',
            headers={
                'Content-Type':         'application/json',
                'x-api-key':            ANTHROPIC_API_KEY,
                'anthropic-version':    '2023-06-01',
            },
            json=data,
            timeout=30
        )
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'error': {'message': f'Proxy error: {str(e)}'}}), 502