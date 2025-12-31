// StudyMate Pro - Personal Study Management System
// Enhanced with Browser + SMS Reminders 📱⏰

document.addEventListener('DOMContentLoaded', () => {

    /* ---------------- CORE ELEMENTS ---------------- */
    const taskForm = document.getElementById('task-form');
    const taskTitle = document.getElementById('task-title');
    const taskDate = document.getElementById('task-date');
    const taskTime = document.getElementById('task-time');
    const taskPriority = document.getElementById('task-priority');
    const taskCategory = document.getElementById('task-category');
    const taskReminder = document.getElementById('task-reminder');
    const userPhoneInput = document.getElementById('user-phone');

    const taskList = document.getElementById('task-list');
    const timeline = document.getElementById('timeline');
    const searchInput = document.getElementById('search-input');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const toastContainer = document.getElementById('toast-container');

    /* ---------------- STATS ---------------- */
    const totalTasksEl = document.getElementById('total-tasks');
    const completedTasksEl = document.getElementById('completed-tasks');
    const progressPercentageEl = document.getElementById('progress-percentage');
    const progressBar = document.getElementById('progress-bar');
    const todayTasksEl = document.getElementById('today-tasks');
    const weekTasksEl = document.getElementById('week-tasks');
    const overdueTasksEl = document.getElementById('overdue-tasks');

    let tasks = JSON.parse(localStorage.getItem('studyTasks')) || [];
    let currentFilter = 'all';
    let searchQuery = '';
    let editingTaskId = null;

    const reminderTimers = {};

    /* ---------------- UTILITIES ---------------- */
    function createUniqueTaskId() {
        return `task_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    }

    function saveTasks() {
        localStorage.setItem('studyTasks', JSON.stringify(tasks));
    }

    function showNotification(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

    function isSameDay(date) {
        return new Date().toDateString() === new Date(date).toDateString();
    }

    function isWithinWeek(date) {
        const now = new Date();
        const taskDate = new Date(date);
        return Math.abs(taskDate - now) <= 7 * 24 * 60 * 60 * 1000;
    }

    function isOverdue(date, time) {
        const now = new Date();
        const taskDateTime = new Date(date + (time ? `T${time}` : 'T23:59'));
        return taskDateTime < now;
    }

    /* ---------------- SMS FUNCTION ---------------- */
    function sendSMSReminder(task) {
        if (!task.phone) return;
        fetch('http://localhost:3000/send-sms', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    phone: task.phone,
    message: `Reminder: ${task.title} is due soon`
  })
});


        
        
    }

    /* ---------------- BROWSER REMINDER ---------------- */
    function scheduleBrowserReminder(task) {
        if (reminderTimers[task.id]) {
            clearTimeout(reminderTimers[task.id]);
        }

        if (task.completed) return;

        const taskDateTime = new Date(task.date + (task.time ? `T${task.time}` : 'T09:00'));
        const reminderMinutes = parseInt(task.reminder || 30);
        const reminderTime = new Date(taskDateTime - reminderMinutes * 60000);
        const now = new Date();

        const delay = reminderTime - now;
        if (delay <= 0) return;

        if (Notification.permission !== 'granted') {
            Notification.requestPermission();
        }

        reminderTimers[task.id] = setTimeout(() => {
            if (task.completed) return;

            if (Notification.permission === 'granted') {
                new Notification('⏰ Study Reminder', {
                    body: `${task.title} is due soon!`
                });
            }

            showNotification(`Reminder: "${task.title}" is approaching`, 'warning');
            sendSMSReminder(task);

            task.reminded = true;
            saveTasks();
        }, delay);
    }

    /* ---------------- RENDER TASKS ---------------- */
    function renderTasks() {
        const filtered = tasks.filter(task => {
            if (searchQuery &&
                !task.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
                !task.category.toLowerCase().includes(searchQuery.toLowerCase())) {
                return false;
            }

            if (currentFilter === 'pending') return !task.completed;
            if (currentFilter === 'completed') return task.completed;
            if (currentFilter === 'overdue') return !task.completed && isOverdue(task.date, task.time);
            return true;
        });

        taskList.innerHTML = '';

        if (filtered.length === 0) {
            taskList.innerHTML = '<p style="text-align:center;">No tasks found</p>';
            return;
        }

        filtered.forEach(task => {
            const div = document.createElement('div');
            div.className = `task-item ${task.priority}-priority ${task.completed ? 'completed' : ''}`;

            div.innerHTML = `
                <div class="task-header">
                    <div>
                        <div class="task-title">${task.title}</div>
                        <div class="task-meta">
                            <span>${task.date}</span>
                            ${task.time ? `<span>${task.time}</span>` : ''}
                            <span>${task.category}</span>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button onclick="editTask('${task.id}')">Edit</button>
                        <button onclick="deleteTask('${task.id}')">Delete</button>
                        <button onclick="toggleComplete('${task.id}')">
                            ${task.completed ? 'Undo' : 'Complete'}
                        </button>
                    </div>
                </div>
            `;
            taskList.appendChild(div);
        });

        updateStats();
    }

    function updateStats() {
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        totalTasksEl.textContent = total;
        completedTasksEl.textContent = completed;
        progressPercentageEl.textContent = total ? Math.round((completed / total) * 100) + '%' : '0%';
        progressBar.style.width = total ? (completed / total) * 100 + '%' : '0%';
        todayTasksEl.textContent = tasks.filter(t => isSameDay(t.date)).length;
        weekTasksEl.textContent = tasks.filter(t => isWithinWeek(t.date)).length;
        overdueTasksEl.textContent = tasks.filter(t => !t.completed && isOverdue(t.date, t.time)).length;
    }

    /* ---------------- GLOBAL FUNCTIONS ---------------- */
    window.editTask = (id) => {
        const task = tasks.find(t => t.id === id);
        if (!task) return;

        taskTitle.value = task.title;
        taskDate.value = task.date;
        taskTime.value = task.time;
        taskPriority.value = task.priority;
        taskCategory.value = task.category;
        taskReminder.value = task.reminder;
        userPhoneInput.value = task.phone;

        editingTaskId = id;
        showNotification('Edit mode enabled', 'info');
    };

    window.deleteTask = (id) => {
        tasks = tasks.filter(t => t.id !== id);
        clearTimeout(reminderTimers[id]);
        saveTasks();
        renderTasks();
    };

    window.toggleComplete = (id) => {
        const task = tasks.find(t => t.id === id);
        task.completed = !task.completed;
        clearTimeout(reminderTimers[id]);
        saveTasks();
        renderTasks();
    };

    /* ---------------- ADD / UPDATE TASK ---------------- */
    taskForm.addEventListener('submit', e => {
        e.preventDefault();

        const taskData = {
            id: editingTaskId || createUniqueTaskId(),
            title: taskTitle.value.trim(),
            date: taskDate.value,
            time: taskTime.value,
            priority: taskPriority.value,
            category: taskCategory.value,
            reminder: taskReminder.value,
            phone: userPhoneInput.value,
            completed: false,
            reminded: false
        };

        if (editingTaskId) {
            const idx = tasks.findIndex(t => t.id === editingTaskId);
            tasks[idx] = taskData;
            editingTaskId = null;
        } else {
            tasks.push(taskData);
        }

        saveTasks();
        renderTasks();
        scheduleBrowserReminder(taskData);
        taskForm.reset();
    });

    searchInput.addEventListener('input', e => {
        searchQuery = e.target.value;
        renderTasks();
    });

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTasks();
        });
    });

    /* ---------------- INIT ---------------- */
    taskDate.value = new Date().toISOString().split('T')[0];
    renderTasks();
    tasks.forEach(scheduleBrowserReminder);
});