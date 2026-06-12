const API_URL = "http://127.0.0.1:5000/api";
let globalCourses = [];
let coursesLoaded = false;

/**
 * 1. STUDENT LOGIN HANDLER
 * Processes login and saves session data for the dashboard.
 */
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const btn = e.target.querySelector('button');

    btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Verifying...';
    btn.disabled = true;

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            // student_id is used for enrollments, name/profile_img for dashboard UI
            localStorage.setItem('student_id', data.student_id);
            localStorage.setItem('name', data.name);
            localStorage.setItem('profile_img', data.profile_img || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png");

            // Honour any pending redirect (e.g. from all_courses.html enroll attempt)
            const redirectTo = localStorage.getItem('redirect_after_login') || 'index.html';
            localStorage.removeItem('redirect_after_login');
            window.location.href = redirectTo;
        } else {
            alert(data.message || "Invalid Email or Password");
            btn.innerHTML = 'Sign In';
            btn.disabled = false;
        }
    } catch (err) {
        alert("Server error. Please ensure your Python (app.py) is running.");
        btn.innerHTML = 'Sign In';
        btn.disabled = false;
    }
}

/**
 * 2. ENROLLMENT GATEKEEPER
 * Checks for authentication before allowing a course enrollment.
 */
async function enrollCourse(courseId) {
    const studentId = localStorage.getItem('student_id');

    if (!studentId || studentId === "null") {
        alert("🔒 Authentication Required: Please sign in or sign up to enroll.");
        localStorage.setItem('redirect_after_login', window.location.pathname.split('/').pop() || 'all_courses.html');
        window.location.href = 'login.html';
        return;
    }

    try {
        const res = await fetch(`${API_URL}/enroll`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: studentId, course_id: courseId })
        });

        if (res.ok) {
            alert("Enrollment Successful!");
            window.location.href = 'student_dashboard.html';
        } else {
            const data = await res.json();
            alert(data.message || "Already enrolled.");
        }
    } catch (e) { 
        console.error("Enrollment Error:", e);
        alert("Connection error. Is the server running?");
    }
}

/**
 * 3. REFINED COURSE LOADER
 * Fetches and displays courses using the professional card design.
 */
async function loadCourses(containerId, isAdmin = false) {
    const container = document.getElementById(containerId);
    if (!container) return;

    try {
        const response = await fetch(`${API_URL}/courses`);
        const courses = await response.json();
        globalCourses = courses;
        
        container.innerHTML = ''; // Silent clearing for professional feel

        courses.forEach((c) => {
            const courseString = encodeURIComponent(JSON.stringify(c));
            const card = document.createElement('div');
            card.className = 'course-card';
            card.onclick = () => showDetails(courseString);
            
            card.innerHTML = `
                <div class="card-img-wrap">
                    <span class="card-badge">Certified Program</span>
                    <img src="${c.img}" alt="${c.title}">
                </div>
                <div class="card-content">
                    <h3>${c.title}</h3>
                    <div class="instructor-info">
                        <i class="fas fa-user-tie"></i>
                        <span>${c.instructor}</span>
                    </div>
                    <div class="card-action">
                        <span class="price-tag">₹${c.price}</span>
                        <button class="btn-view">Details</button>
                    </div>
                </div>`;
            container.appendChild(card);
        });
    } catch (e) {
        console.error("Load Error:", e);
        container.innerHTML = '<p style="text-align:center; grid-column: 1/-1;">Failed to load catalog.</p>';
    }
}

/**
 * 4. REFINED MODAL VIEW
 * Displays full course details, syllabus, and instructor bio in a modal.
 */
function showDetails(encodedData) {
    const course = JSON.parse(decodeURIComponent(encodedData));
    const modal = document.getElementById('course-detail-modal');
    const content = document.getElementById('detail-content');

    if (!modal || !content) return;

    content.innerHTML = `
        <div class="detail-grid">
            <div class="detail-main">
                <img src="${course.img}" style="width:100%; height:320px; object-fit:cover; border-radius:20px; margin-bottom:25px; box-shadow: 0 10px 20px rgba(0,0,0,0.1);">
                <h2 style="font-size:2.2rem; font-weight:700; color:var(--dark);">${course.title}</h2>
                <div class="syllabus-area" style="background: #f8fafc; padding: 25px; border-radius: 15px; border-left: 5px solid var(--primary); margin-top: 20px;">
                    <h4 style="margin-bottom:12px; color:var(--primary); font-size:1.1rem;"><i class="fas fa-list-ul"></i> Academic Syllabus</h4>
                    <p style="white-space: pre-line; color:#444; font-size:0.95rem;">${course.syllabus || 'The detailed curriculum is being updated by the department.'}</p>
                </div>
            </div>
            <div class="instructor-sidebar" style="background: #eff6ff; padding: 25px; border-radius: 18px; height: fit-content;">
                <h4 style="border-bottom:2px solid var(--primary); padding-bottom:8px; margin-bottom:15px; font-size:1.1rem;">Program Instructor</h4>
                <p style="font-weight:700; font-size:1.2rem; color:var(--dark);">${course.instructor}</p>
                <p style="font-size:0.85rem; color:var(--gray); margin-top:10px; line-height:1.6;">${course.tutor_bio || 'Distinguished Faculty member with extensive research and industry experience.'}</p>
                
                <div style="margin-top:35px; padding-top:20px; border-top:1px dashed #cbd5e1;">
                    <button onclick="enrollCourse(${course.id})" style="width:100%; padding:16px; background:var(--primary); color:white; border:none; border-radius:12px; font-weight:700; cursor:pointer; font-size:1.05rem; box-shadow: 0 4px 12px rgba(0, 86, 179, 0.2);">
                        Enroll Now
                    </button>
                </div>
            </div>
        </div>`;
    
    // Ensure the modal uses the 'active' class for visibility if using your premium CSS
    modal.classList.add('active'); 
    modal.style.display = 'flex'; // Fallback for standard display
}