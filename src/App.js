import React, { useState, useEffect } from 'react';

// --- API CONFIGURATION ---
// Ensure your json-server is running: npx json-server --watch db.json --port 3001
const API_URL = 'http://localhost:3001';

// --- HELPER FUNCTIONS ---

// 1. Format Time (e.g., "14:30" -> "2:30 PM")
const formatTimeAMPM = (timeStr) => {
  if (!timeStr) return "";
  const [hours, minutes] = timeStr.split(':');
  let h = parseInt(hours, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12; 
  return `${h}:${minutes} ${ampm}`;
};

// 2. Calculate Decimal Time (e.g., "1.50 Hr")
const calculateTotalTimeDecimal = (startStr, endStr) => {
  if (!startStr || !endStr) return "0.00 Hr";
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh, em] = endStr.split(':').map(Number);
  let startMins = (sh * 60) + sm;
  let endMins = (eh * 60) + em;
  if (endMins < startMins) endMins += 24 * 60; // Handle overnight
  const diffMins = endMins - startMins;
  return (diffMins / 60).toFixed(2) + " Hr";
};

// 3. Get Minutes Difference (Math logic for validation)
const getMinutesBetween = (startStr, endStr) => {
  if (!startStr || !endStr) return 0;
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh, em] = endStr.split(':').map(Number);
  let startMins = (sh * 60) + sm;
  let endMins = (eh * 60) + em;
  if (endMins < startMins) endMins += 24 * 60;
  return endMins - startMins;
};

// 4. Get Today's Date (e.g., "2026-02-16")
const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// 5. Convert Time to Minutes (e.g., "01:00" -> 60)
const timeToMinutes = (timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
};

// --- MAIN APPLICATION COMPONENT ---
export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentView, setCurrentView] = useState('dashboard');
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  
  // App State
  const [taskToEdit, setTaskToEdit] = useState(null); 
  const [targetUserEmail, setTargetUserEmail] = useState(''); 
  const [viewingTask, setViewingTask] = useState(null); 

  // --- 1. FETCH DATA ---
  const refreshData = async () => {
    try {
      const usersResponse = await fetch(`${API_URL}/users`);
      const tasksResponse = await fetch(`${API_URL}/tasks`);
      const usersData = await usersResponse.json();
      const tasksData = await tasksResponse.json();
      
      setUsers(usersData);
      // Reverse tasks so newest appears first
      setTasks(tasksData.reverse());
    } catch (error) {
      console.error("Database Error:", error);
    }
  };

  useEffect(() => {
    refreshData();
    // Load Bootstrap Styles Dynamically
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css';
    document.head.appendChild(link);
    const iconLink = document.createElement('link');
    iconLink.rel = 'stylesheet';
    iconLink.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.1/font/bootstrap-icons.css';
    document.head.appendChild(iconLink);
  }, []);

  // --- 2. HANDLERS (Login/Logout/Save/Delete) ---
  const handleLogin = (user) => setCurrentUser(user);
  
  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentView('dashboard');
    setTaskToEdit(null);
    setTargetUserEmail('');
    setViewingTask(null);
  };

  const handleSaveTask = async (taskData) => {
    const totalTime = calculateTotalTimeDecimal(taskData.start, taskData.end);
    
    if (taskToEdit) {
      // Update Existing Task
      const updatedTask = { ...tasks.find(t => t.id === taskToEdit.id), task: taskData.title, description: taskData.desc, start: taskData.start, end: taskData.end, total: totalTime };
      await fetch(`${API_URL}/tasks/${taskToEdit.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updatedTask) });
      
      setTasks(tasks.map(t => t.id === taskToEdit.id ? updatedTask : t));
      setTaskToEdit(null);
    } else {
      // Create New Task
      const newTask = { id: String(Date.now()), task: taskData.title, description: taskData.desc, start: taskData.start, end: taskData.end, total: totalTime, createdBy: currentUser.email, creatorName: currentUser.name, date: getTodayDateString() };
      await fetch(`${API_URL}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newTask) });
      
      // Add to TOP of list
      setTasks([newTask, ...tasks]);
    }
  };

  const handleDeleteTask = async (id) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      await fetch(`${API_URL}/tasks/${id}`, { method: 'DELETE' });
      setTasks(tasks.filter(t => t.id !== id)); 
    }
  };

  const handleEditTask = (task) => {
    setTaskToEdit(task);
    if (currentUser.role === 'admin' && currentView === 'search') setCurrentView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- 3. RENDER LOGIC ---
  if (!currentUser) {
    return <LoginContainer users={users} onLogin={handleLogin} refreshData={refreshData} />;
  }

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      {viewingTask && <WatchModal task={viewingTask} onClose={() => setViewingTask(null)} />}
      
      <Header currentUser={currentUser} onLogout={handleLogout} />
      
      <div className="container-fluid px-4 py-3 bg-white" style={{ minHeight: 'calc(100vh - 60px)' }}>
        {currentUser.role === 'admin' ? (
          currentView === 'dashboard' ? (
            <AdminDashboard 
              currentUser={currentUser} users={users} tasks={tasks} 
              onNavigate={() => { setTargetUserEmail(''); setCurrentView('search'); }} 
              onNavigateUser={(email) => { setTargetUserEmail(email); setCurrentView('search'); }} 
              taskToEdit={taskToEdit} onSave={handleSaveTask} onCancelEdit={() => setTaskToEdit(null)} 
            />
          ) : (
            <TaskSearchView 
              currentUser={currentUser} tasks={tasks} users={users} 
              onNavigate={() => setCurrentView('dashboard')} targetUserEmail={targetUserEmail} 
              setTargetUserEmail={setTargetUserEmail} onEdit={handleEditTask} onDelete={handleDeleteTask} setViewingTask={setViewingTask} 
            />
          )
        ) : (
          currentView === 'dashboard' ? (
            <EmployeeDashboard 
              currentUser={currentUser} tasks={tasks} 
              onNavigate={() => setCurrentView('search')} onSave={handleSaveTask} 
              onEdit={handleEditTask} onDelete={handleDeleteTask} setViewingTask={setViewingTask} 
              taskToEdit={taskToEdit} onCancelEdit={() => setTaskToEdit(null)} 
            />
          ) : (
            <TaskSearchView 
              currentUser={currentUser} tasks={tasks} users={users} 
              onNavigate={() => setCurrentView('dashboard')} onEdit={handleEditTask} 
              onDelete={handleDeleteTask} setViewingTask={setViewingTask} 
            />
          )
        )}
      </div>
    </div>
  );
}

// --- SUB COMPONENTS ---

const Header = ({ currentUser, onLogout }) => (
  <nav className="navbar" style={{ backgroundColor: '#0dcaf0', padding: '10px 20px' }}>
    <div className="container-fluid d-flex justify-content-between align-items-center">
      <div className="d-flex align-items-center gap-2">
         <i className="bi bi-boxes" style={{ fontSize: '24px', color: '#1a1a1a' }}></i>
         <span className="fw-bold text-dark d-none d-sm-block">Welcome, {currentUser.role === 'admin' ? 'Admin' : currentUser.name}</span>
      </div>
      <button оnClick={onLogout} className="btn btn-primary btn-sm px-3 py-1 fw-medium shadow-none" style={{ backgroundColor: '#0d6efd', border: 'none', borderRadius: '4px' }}>Logout</button>
    </div>
  </nav>
);

const LoginContainer = ({ users, onLogin, refreshData }) => {
  const [authStep, setAuthStep] = useState('selection'); 
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e, role) => {
    e.preventDefault();
    const user = users.find(u => u.email === email && u.password === password && u.role === role);
    if (user) onLogin(user);
    else setError('Invalid credentials');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (users.find(u => u.email === email)) return setError('Email exists');
    const newUser = { id: String(Date.now()), email, password, name, role: 'user' };
    await fetch(`${API_URL}/users`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newUser) });
    await refreshData();
    onLogin(newUser);
  };

  const clear = (step) => { setError(''); setEmail(''); setPassword(''); setName(''); setAuthStep(step); };

  return (
    <div className="d-flex justify-content-center align-items-center vh-100" style={{ backgroundColor: '#f8f9fa' }}>
      <div className="card shadow-sm" style={{ width: '400px', border: 'none', borderRadius: '8px' }}>
        <div className="card-header text-center text-white" style={{ backgroundColor: '#0dcaf0', borderTopLeftRadius: '8px', borderTopRightRadius: '8px' }}>
          <h4 className="mb-0 text-dark fw-bold">{authStep === 'selection' ? 'Select Login' : authStep === 'register' ? 'Register' : 'Login'}</h4>
        </div>
        <div className="card-body p-4">
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          {authStep === 'selection' && (
            <div className="d-flex flex-column gap-3">
              <button оnClick={() => clear('admin')} className="btn btn-outline-primary py-3">Admin Login</button>
              <button оnClick={() => clear('employee')} className="btn btn-primary py-3" style={{ backgroundColor: '#0d6efd' }}>Employee Login</button>
            </div>
          )}
          {(authStep === 'admin' || authStep === 'employee') && (
            <form оnSubmit={(e) => handleLogin(e, authStep === 'admin' ? 'admin' : 'user')}>
              <div className="mb-3"><label className="small text-muted">Email</label><input type="email" className="form-control" value={email} оnChange={e => setEmail(e.target.value)} required /></div>
              <div className="mb-4"><label className="small text-muted">Password</label><input type="password" className="form-control" value={password} оnChange={e => setPassword(e.target.value)} required /></div>
              <button type="submit" className="btn btn-primary w-100 mb-3" style={{ backgroundColor: '#0d6efd' }}>Login</button>
              {authStep === 'employee' && <div className="text-center mb-3"><a href="#!" оnClick={() => clear('register')}>Register Here</a></div>}
              <button type="button" оnClick={() => clear('selection')} className="btn btn-light w-100">Back</button>
            </form>
          )}
          {authStep === 'register' && (
            <form оnSubmit={handleRegister}>
              <div className="mb-3"><label className="small text-muted">Name</label><input type="text" className="form-control" value={name} оnChange={e => setName(e.target.value)} required /></div>
              <div className="mb-3"><label className="small text-muted">Email</label><input type="email" className="form-control" value={email} оnChange={e => setEmail(e.target.value)} required /></div>
              <div className="mb-4"><label className="small text-muted">Password</label><input type="password" className="form-control" value={password} оnChange={e => setPassword(e.target.value)} required /></div>
              <button type="submit" className="btn btn-success w-100 mb-3">Register</button>
              <button type="button" оnClick={() => clear('employee')} className="btn btn-light w-100">Back</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

const WatchModal = ({ task, onClose }) => (
  <>
    <div className="modal-backdrop fade show" style={{ zIndex: 1040, backgroundColor: 'rgba(0,0,0,0.5)' }}></div>
    <div className="modal fade show d-block" tabIndex="-1" style={{ zIndex: 1050 }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header border-bottom-0 pb-0">
            <h5 className="modal-title fw-bold text-dark">Task Details</h5>
            <button type="button" className="btn-close" оnClick={onClose}></button>
          </div>
          <div className="modal-body pt-3 pb-4 px-4">
            <div className="row mb-2"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>Task Date</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{task.date}</div></div>
            <div className="row mb-2"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>Task</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{task.task}</div></div>
            <div className="row mb-2"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>Description</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{task.description}</div></div>
            <div className="row mb-2"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>Start</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{formatTimeAMPM(task.start)}</div></div>
            <div className="row mb-2"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>End</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{formatTimeAMPM(task.end)}</div></div>
            <div className="row"><div className="col-4 fw-bold text-dark" style={{fontSize: '14px'}}>Total</div><div className="col-8 text-dark" style={{fontSize: '14px'}}>{task.total}</div></div>
          </div>
          <div className="modal-footer border-top-0 pt-0 pe-4 pb-3">
            <button className="btn btn-primary btn-sm px-4" style={{backgroundColor: '#0d6efd'}} оnClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  </>
);

const AdminDashboard = ({ users, tasks, onNavigateUser, onNavigate, taskToEdit, onSave, onCancelEdit, currentUser }) => {
  const [search, setSearch] = useState('');
  const filteredUsers = users.filter(u => u.role === 'user' && u.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="animate__animated animate__fadeIn">
      <div className="d-flex justify-content-between mb-4 border-bottom pb-3">
        <h3 className="m-0 fw-bold text-dark">Employee Task Dashboard</h3>
        <button оnClick={onNavigate} className="btn btn-primary" style={{ backgroundColor: '#0d6efd' }}>View All Tasks</button>
      </div>
      {taskToEdit && <TaskForm onSave={onSave} editingTask={taskToEdit} onCancel={onCancelEdit} tasks={tasks} currentUser={currentUser} />}
      {!taskToEdit && (
        <>
          <div className="d-flex justify-content-center mb-4">
            <div className="position-relative w-100" style={{maxWidth: '400px'}}>
               <input type="text" placeholder="Search employee..." value={search} оnChange={e => setSearch(e.target.value)} className="form-control" />
               <i className="bi bi-search position-absolute" style={{ right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#6c757d'}}></i>
            </div>
          </div>
          <div className="table-responsive border rounded">
            <table className="table mb-0 text-center">
              <thead className="bg-dark text-white"><tr><th>S.No</th><th>Name</th><th>Email</th><th>Tasks</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredUsers.map((u, i) => (
                  <tr key={u.id}>
                    <td>{i + 1}</td><td>{u.name}</td><td>{u.email}</td>
                    <td>{tasks.filter(t => t.createdBy === u.email).length} Tasks</td>
                    <td><button оnClick={() => onNavigateUser(u.email)} className="btn btn-sm btn-primary">View Details</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

const EmployeeDashboard = ({ currentUser, tasks, onNavigate, onSave, onEdit, onDelete, setViewingTask, taskToEdit, onCancelEdit }) => {
  const userTasks = tasks.filter(t => t.createdBy === currentUser.email);
  return (
    <div className="animate__animated animate__fadeIn">
      <div className="d-flex justify-content-between mb-4 border-bottom pb-3">
        <h3 className="m-0 fw-bold">Employee Task Dashboard</h3>
        <button оnClick={onNavigate} className="btn btn-primary" style={{ backgroundColor: '#0d6efd' }}>Go to Task Detail</button>
      </div>
      <TaskForm onSave={onSave} editingTask={taskToEdit} onCancel={onCancelEdit} tasks={tasks} currentUser={currentUser} />
      <TaskTable tasks={userTasks} onEdit={onEdit} onDelete={onDelete} setViewingTask={setViewingTask} canModifyTodayOnly={true} />
      <DailySummary tasks={userTasks} />
    </div>
  );
};

const TaskSearchView = ({ tasks, users, currentUser, onNavigate, targetUserEmail, setTargetUserEmail, onEdit, onDelete, setViewingTask }) => {
  const [filters, setFilters] = useState({ date: '', from: '', to: '', task: '', month: '' });
  const isAdmin = currentUser.role === 'admin';

  let visibleTasks = isAdmin 
    ? (targetUserEmail ? tasks.filter(t => t.createdBy === targetUserEmail) : tasks)
    : tasks.filter(t => t.createdBy === currentUser.email);

  const filtered = visibleTasks.filter(t => {
    if (filters.date && t.date !== filters.date) return false;
    if (filters.from && t.date < filters.from) return false;
    if (filters.to && t.date > filters.to) return false;
    if (filters.month && !t.date.startsWith(filters.month)) return false;
    if (filters.task && !t.task.toLowerCase().includes(filters.task.toLowerCase())) return false;
    return true;
  });
  
  const totalMins = filtered.reduce((acc, t) => acc + getMinutesBetween(t.start, t.end), 0);
  const totalFormatted = `${Math.floor(totalMins/60).toString().padStart(2,'0')}:${(totalMins%60).toString().padStart(2,'0')} hrs`;

  return (
    <div className="animate__animated animate__fadeIn">
      <div className="row g-3 mb-3">
        <div className="col"><label className="fw-bold small">Date</label><input type="date" className="form-control" max={getTodayDateString()} оnChange={e => setFilters({...filters, date: e.target.value, from: '', to: '', month: ''})} /></div>
        <div className="col"><label className="fw-bold small">From</label><input type="date" className="form-control" max={getTodayDateString()} оnChange={e => setFilters({...filters, from: e.target.value, date: '', month: ''})} /></div>
        <div className="col"><label className="fw-bold small">To</label><input type="date" className="form-control" max={getTodayDateString()} оnChange={e => setFilters({...filters, to: e.target.value, date: '', month: ''})} /></div>
        <div className="col"><label className="fw-bold small">Month</label><input type="month" className="form-control" оnChange={e => setFilters({...filters, month: e.target.value, date: '', from: '', to: ''})} /></div>
        <div className="col"><label className="fw-bold small">Task Search</label><input type="text" placeholder="Search Task..." className="form-control" оnChange={e => setFilters({...filters, task: e.target.value})} /></div>
      </div>
      
      {isAdmin && targetUserEmail && <div className="mb-3"><span className="badge bg-primary">Viewing: {users.find(u => u.email === targetUserEmail)?.name} <i className="bi bi-x ms-2 cursor-pointer" оnClick={() => setTargetUserEmail('')}></i></span></div>}
      
      <div className="table-responsive border rounded">
        <table className="table mb-0 text-center">
          <thead className="bg-dark text-white"><tr><th>Task</th><th>Employee</th><th>Desc</th><th>Date</th><th>Start</th><th>End</th><th>Total</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map(t => (
              <tr key={t.id}>
                <td>{t.task}</td><td>{t.creatorName}</td><td>{t.description}</td><td>{t.date}</td><td>{formatTimeAMPM(t.start)}</td><td>{formatTimeAMPM(t.end)}</td><td>{t.total}</td>
                <td>
                  <div className="d-flex justify-content-center gap-1">
                    <button оnClick={() => setViewingTask(t)} className="btn btn-sm btn-primary"><i className="bi bi-eye-fill"></i></button>
                    {isAdmin && (
                        <>
                            <button оnClick={() => onEdit(t)} className="btn btn-sm btn-success"><i className="bi bi-pencil-fill"></i></button>
                            <button оnClick={() => onDelete(t.id)} className="btn btn-sm btn-danger"><i className="bi bi-trash-fill"></i></button>
                        </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border rounded px-4 py-3 mt-4 bg-white"><h6 className="fw-bold mb-2">Summary</h6><div style={{ fontSize: '14px' }}><strong>Total Time:</strong> {totalFormatted}</div></div>
      <button оnClick={onNavigate} className="btn btn-outline-secondary mt-3">Back to Dashboard</button>
    </div>
  );
};

const TaskForm = ({ onSave, editingTask, onCancel, tasks, currentUser }) => {
  const [f, setF] = useState({ title: '', desc: '', start: '', end: '' });
  const [errors, setErrors] = useState({});

  useEffect(() => { 
    if (editingTask) setF({ title: editingTask.task, desc: editingTask.description, start: editingTask.start, end: editingTask.end }); 
    else setF({ title: '', desc: '', start: '', end: '' }); 
    setErrors({});
  }, [editingTask]);

  const handleSubmit = () => {
    let newErrors = {};
    if (!f.title.trim()) newErrors.title = "Task name is required";
    if (!f.desc.trim()) newErrors.desc = "Description is required";
    if (!f.start) newErrors.start = "Start time is required";
    if (!f.end) newErrors.end = "End time is required";
    
    // Time Validation
    const newStart = timeToMinutes(f.start);
    let newEnd = timeToMinutes(f.end);
    if (newEnd < newStart) newEnd += 1440;

    const todayStr = getTodayDateString();
    const ownerEmail = editingTask ? editingTask.createdBy : currentUser.email;
    const existingTasks = tasks.filter(t => t.createdBy === ownerEmail && t.date === todayStr && (editingTask ? t.id !== editingTask.id : true));

    const hasOverlap = existingTasks.some(t => {
        const tStart = timeToMinutes(t.start);
        let tEnd = timeToMinutes(t.end);
        if (tEnd < tStart) tEnd += 1440;
        return (newStart < tEnd && newEnd > tStart);
    });

    if (hasOverlap) newErrors.general = "Time overlaps with an existing task.";

    const newDuration = newEnd - newStart;
    const existingTotal = existingTasks.reduce((acc, t) => {
        const tStart = timeToMinutes(t.start);
        let tEnd = timeToMinutes(t.end);
        if (tEnd < tStart) tEnd += 1440;
        return acc + (tEnd - tStart);
    }, 0);

    if (existingTotal + newDuration > 1440) newErrors.general = "Total daily work cannot exceed 24 hours.";

    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);
    
    onSave(f);
    if (!editingTask) setF({ title: '', desc: '', start: '', end: '' });
  };
  
  return (
    <div className="mb-4">
      {errors.general && <div className="alert alert-danger p-2 mb-3 small">{errors.general}</div>}
      <div className="mb-3">
        <label className="small text-muted">Title</label>
        <input className="form-control" value={f.title} оnChange={e => setF({...f, title: e.target.value})} style={{borderColor: errors.title ? 'red' : ''}} />
        {errors.title && <div className="text-danger small">{errors.title}</div>}
      </div>
      <div className="mb-3">
        <label className="small text-muted">Desc</label>
        <input className="form-control" value={f.desc} оnChange={e => setF({...f, desc: e.target.value})} style={{borderColor: errors.desc ? 'red' : ''}} />
        {errors.desc && <div className="text-danger small">{errors.desc}</div>}
      </div>
      <div className="row g-3">
        <div className="col"><label className="small text-muted">Start</label><input type="time" className="form-control" value={f.start} оnChange={e => setF({...f, start: e.target.value})} style={{borderColor: errors.start ? 'red' : ''}} />{errors.start && <div className="text-danger small">{errors.start}</div>}</div>
        <div className="col"><label className="small text-muted">End</label><input type="time" className="form-control" value={f.end} оnChange={e => setF({...f, end: e.target.value})} style={{borderColor: errors.end ? 'red' : ''}} />{errors.end && <div className="text-danger small">{errors.end}</div>}</div>
        <div className="col d-flex align-items-end"><button оnClick={handleSubmit} className="btn btn-primary w-100">{editingTask ? 'Update' : 'Add'}</button>{editingTask && <button оnClick={onCancel} className="btn btn-light ms-2">Cancel</button>}</div>
      </div>
    </div>
  );
};

const TaskTable = ({ tasks, onEdit, onDelete, setViewingTask, canModifyTodayOnly }) => {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState(5);
  const current = tasks.slice((page-1)*rows, page*rows);
  const isToday = (d) => d === getTodayDateString();

  return (
    <>
      <div className="table-responsive border rounded"><table className="table mb-0 text-center"><thead className="bg-dark text-white"><tr><th>Task</th><th>Desc</th><th>Start</th><th>End</th><th>Total</th><th>Actions</th></tr></thead><tbody>
        {current.map(t => (
          <tr key={t.id}><td>{t.task}</td><td>{t.description}</td><td>{formatTimeAMPM(t.start)}</td><td>{formatTimeAMPM(t.end)}</td><td>{t.total}</td><td>
            <div className="d-flex justify-content-center gap-1"><button оnClick={() => setViewingTask(t)} className="btn btn-sm btn-primary"><i className="bi bi-eye-fill"></i></button><button оnClick={() => onEdit(t)} disabled={canModifyTodayOnly && !isToday(t.date)} className="btn btn-sm btn-success"><i className="bi bi-pencil-fill"></i></button><button оnClick={() => onDelete(t.id)} disabled={canModifyTodayOnly && !isToday(t.date)} className="btn btn-sm btn-danger"><i className="bi bi-trash-fill"></i></button></div>
          </td></tr>
        ))}
      </tbody></table></div>
      <div className="d-flex justify-content-end align-items-center mt-3 small"><select оnChange={e => setRows(Number(e.target.value))} className="form-select form-select-sm w-auto me-3"><option value={5}>5</option><option value={10}>10</option></select><span>{(page-1)*rows+1}-{Math.min(page*rows, tasks.length)} of {tasks.length}</span><div className="ms-3"><i className="bi bi-chevron-left cursor-pointer" оnClick={() => setPage(Math.max(1, page-1))}></i> <i className="bi bi-chevron-right cursor-pointer ms-2" оnClick={() => setPage(Math.min(Math.ceil(tasks.length/rows), page+1))}></i></div></div>
    </>
  );
};

const DailySummary = ({ tasks }) => {
  const todayTasks = tasks.filter(t => t.date === getTodayDateString());
  const mins = todayTasks.reduce((acc, t) => acc + getMinutesBetween(t.start, t.end), 0);
  const fmt = (m) => `${Math.floor(m/60).toString().padStart(2,'0')}:${(m%60).toString().padStart(2,'0')}`;
  return (<div className="border rounded p-3 mt-3 bg-white"><h6 className="fw-bold mb-2">Daily Summary:</h6><div className="small"><strong>Total:</strong> {fmt(mins)} <span className="mx-1 fw-bold">|</span> <strong>Required:</strong> 09:00 <span className="mx-1 fw-bold">|</span> <span className="text-danger fw-bold">Remaining: {fmt(Math.max(0, 540-mins))}</span></div></div>);
};