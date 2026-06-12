from app import app, db, Course, Faculty, Student, Quiz, QuizQuestion
from werkzeug.security import generate_password_hash

def seed_data():
    with app.app_context():
        print("Refreshing database schema...")
        db.drop_all()
        db.create_all()

        print("Seeding test students...")
        students = [
            Student(name="Test Student", email="student@nptel.in",
                    password=generate_password_hash("student@123"), role="student"),
            Student(name="Demo User",   email="demo@nptel.in",
                    password=generate_password_hash("demo@123"),    role="student"),
        ]
        db.session.add_all(students)
        db.session.commit()
        print("✔ Students seeded. Login: student@nptel.in / student@123")

        print("Seeding courses...")
        courses = [
            Course(
                title="Python for Data Science",
                instructor="Prof. Raghunathan",
                price=1200,
                category="Data Science",
                img="https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=500",
                youtube_url="https://www.youtube.com/watch?v=LHBE6Q9XlzI",
                description="Master Python for data analysis, visualization, and statistical modeling.",
                tutor_bio="Senior Professor at IIT Madras with 20 years of research experience.",
                syllabus="Week 1: Python Basics\nWeek 2: Pandas & NumPy\nWeek 3: Visualization\nWeek 4: Statistics"
            ),
            Course(
                title="Advanced Java Programming",
                instructor="Prof. Debasis Samanta",
                price=1500,
                category="Programming",
                img="https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500",
                youtube_url="https://www.youtube.com/watch?v=xk4_1vDrzzo",
                description="Deep dive into Java Collections, Multithreading, and JVM internals.",
                tutor_bio="Professor at IIT Kharagpur, author of 3 Java textbooks.",
                syllabus="Week 1: JVM Architecture\nWeek 2: Generics & Collections\nWeek 3: Multithreading"
            ),
            Course(
                title="Digital Marketing 101",
                instructor="Dr. Aradhna Malik",
                price=999,
                category="Management",
                img="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=500",
                youtube_url="https://www.youtube.com/watch?v=nU-IIXBWlS4",
                description="Learn SEO, SEM, and Social Media strategies for business growth.",
                tutor_bio="Expert in Business Communication at IIM.",
                syllabus="Week 1: SEO Basics\nWeek 2: Social Media Campaigns\nWeek 3: Analytics"
            ),
            Course(
                title="Cloud Computing Basics",
                instructor="Prof. Soumya Kanti Ghosh",
                price=2100,
                category="Engineering",
                img="https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=500",
                youtube_url="https://www.youtube.com/watch?v=M988_fsOSWo",
                description="Introduction to Cloud infrastructure, Virtualization, and Azure/AWS basics.",
                tutor_bio="Faculty at IIT Kharagpur, expert in Distributed Systems.",
                syllabus="Week 1: Intro to Cloud\nWeek 2: Virtualization\nWeek 3: AWS Basics"
            ),
        ]
        db.session.add_all(courses)
        db.session.commit()
        print("✔ Courses seeded.")

        print("Seeding faculty accounts...")
        faculty_accounts = [
            Faculty(name="Dr. Sarah Chen",        email="sarah.chen@nptel.in",  password=generate_password_hash("faculty@123"), department="Quantum Physics"),
            Faculty(name="Prof. Julian Vane",      email="julian.vane@nptel.in", password=generate_password_hash("faculty@123"), department="Artificial Intelligence"),
            Faculty(name="Prof. Raghunathan",      email="raghunathan@nptel.in", password=generate_password_hash("faculty@123"), department="Data Science"),
            Faculty(name="Prof. Debasis Samanta",  email="debasis@nptel.in",     password=generate_password_hash("faculty@123"), department="Programming"),
            Faculty(name="Dr. Aradhna Malik",      email="aradhna@nptel.in",     password=generate_password_hash("faculty@123"), department="Management"),
        ]
        db.session.add_all(faculty_accounts)
        db.session.commit()
        print("✔ Faculty accounts seeded.")

        print("Seeding quizzes for all courses...")

        quiz_data = [
            {
                "course_title": "Python for Data Science",
                "quizzes": [
                    {
                        "title": "Python Basics Quiz",
                        "description": "Test your understanding of Python fundamentals.",
                        "created_at": "30 Mar 2026",
                        "questions": [
                            ("Explain the difference between a list and a tuple in Python.", 10),
                            ("What is a lambda function? Give an example.", 10),
                            ("How does Pandas handle missing data? Explain with examples.", 10),
                        ]
                    },
                    {
                        "title": "Data Visualisation Quiz",
                        "description": "Test your knowledge of Matplotlib and Seaborn.",
                        "created_at": "31 Mar 2026",
                        "questions": [
                            ("What is the difference between plt.show() and plt.savefig()?", 10),
                            ("When would you use a box plot over a histogram? Explain with an example.", 10),
                            ("Write a code snippet to plot a line graph using Matplotlib.", 10),
                        ]
                    },
                    {
                        "title": "Statistics & NumPy Quiz",
                        "description": "Assess your understanding of statistical concepts and NumPy.",
                        "created_at": "01 Apr 2026",
                        "questions": [
                            ("Explain the Central Limit Theorem and its significance in data science.", 10),
                            ("What is broadcasting in NumPy? Provide an example.", 10),
                            ("Differentiate between variance and standard deviation.", 10),
                        ]
                    }
                ]
            },
            {
                "course_title": "Advanced Java Programming",
                "quizzes": [
                    {
                        "title": "JVM & Core Java Quiz",
                        "description": "Test your knowledge of JVM internals and core Java concepts.",
                        "created_at": "30 Mar 2026",
                        "questions": [
                            ("What are the main components of the JVM architecture? Explain each briefly.", 10),
                            ("What is the difference between stack memory and heap memory in Java?", 10),
                            ("Explain the concept of garbage collection in Java.", 10),
                        ]
                    },
                    {
                        "title": "Collections & Generics Quiz",
                        "description": "Evaluate your understanding of Java Collections Framework and Generics.",
                        "created_at": "31 Mar 2026",
                        "questions": [
                            ("Explain the difference between ArrayList and LinkedList in Java.", 10),
                            ("What is a generic class? Write a simple example in Java.", 10),
                            ("How does HashMap work internally? What is hashing?", 10),
                        ]
                    },
                    {
                        "title": "Multithreading Quiz",
                        "description": "Test your knowledge of Java Multithreading and Concurrency.",
                        "created_at": "01 Apr 2026",
                        "questions": [
                            ("What is a deadlock in Java? How can it be avoided?", 10),
                            ("Explain the difference between the Runnable interface and extending Thread class.", 10),
                            ("What is the synchronized keyword used for in Java?", 10),
                        ]
                    }
                ]
            },
            {
                "course_title": "Digital Marketing 101",
                "quizzes": [
                    {
                        "title": "SEO Fundamentals Quiz",
                        "description": "Test your understanding of Search Engine Optimisation basics.",
                        "created_at": "30 Mar 2026",
                        "questions": [
                            ("What is the difference between on-page SEO and off-page SEO?", 10),
                            ("Explain the role of keywords in SEO strategy.", 10),
                            ("What are backlinks and why are they important for ranking?", 10),
                        ]
                    },
                    {
                        "title": "Social Media Marketing Quiz",
                        "description": "Assess your knowledge of social media campaign strategies.",
                        "created_at": "31 Mar 2026",
                        "questions": [
                            ("What are the key components of a successful social media campaign?", 10),
                            ("Explain the concept of content calendar and its importance.", 10),
                            ("How do you measure the ROI of a social media campaign?", 10),
                        ]
                    },
                    {
                        "title": "Analytics & SEM Quiz",
                        "description": "Test your knowledge of digital analytics and paid advertising.",
                        "created_at": "01 Apr 2026",
                        "questions": [
                            ("What is Google Analytics and what key metrics does it track?", 10),
                            ("Explain the difference between CPC, CPM, and CPA in paid advertising.", 10),
                            ("What is A/B testing and how is it applied in digital marketing?", 10),
                        ]
                    }
                ]
            },
            {
                "course_title": "Cloud Computing Basics",
                "quizzes": [
                    {
                        "title": "Cloud Concepts Quiz",
                        "description": "Test your understanding of fundamental cloud computing concepts.",
                        "created_at": "30 Mar 2026",
                        "questions": [
                            ("What are the three main service models of cloud computing? Explain each.", 10),
                            ("Differentiate between public cloud, private cloud, and hybrid cloud.", 10),
                            ("What is elasticity in cloud computing and why is it important?", 10),
                        ]
                    },
                    {
                        "title": "Virtualisation Quiz",
                        "description": "Evaluate your knowledge of virtualisation and containerisation.",
                        "created_at": "31 Mar 2026",
                        "questions": [
                            ("What is a hypervisor? Explain Type 1 and Type 2 hypervisors.", 10),
                            ("What is the difference between a Virtual Machine and a Docker container?", 10),
                            ("Explain the concept of container orchestration and why Kubernetes is used.", 10),
                        ]
                    },
                    {
                        "title": "AWS Basics Quiz",
                        "description": "Test your knowledge of Amazon Web Services core services.",
                        "created_at": "01 Apr 2026",
                        "questions": [
                            ("What is Amazon EC2 and how does it differ from traditional hosting?", 10),
                            ("Explain the purpose of Amazon S3 and give two common use cases.", 10),
                            ("What is the AWS IAM service used for? Why is it critical for security?", 10),
                        ]
                    }
                ]
            }
        ]

        for course_quiz_set in quiz_data:
            course = Course.query.filter_by(title=course_quiz_set["course_title"]).first()
            if not course:
                print(f"  ⚠ Course not found: {course_quiz_set['course_title']}")
                continue
            for qd in course_quiz_set["quizzes"]:
                quiz = Quiz(
                    course_id=course.id,
                    title=qd["title"],
                    description=qd["description"],
                    created_at=qd["created_at"]
                )
                db.session.add(quiz)
                db.session.flush()
                for order, (q_text, max_sc) in enumerate(qd["questions"], 1):
                    db.session.add(QuizQuestion(
                        quiz_id=quiz.id,
                        question_text=q_text,
                        max_score=max_sc,
                        question_order=order
                    ))
            print(f"  ✔ Quizzes seeded for: {course_quiz_set['course_title']}")

        db.session.commit()
        print("✔ All quizzes seeded.")

        print("✅ Database seeded successfully!")

if __name__ == "__main__":
    seed_data()