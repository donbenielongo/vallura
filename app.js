import React, { useState, useEffect } from 'react';
import { Calendar, Clock, User, Check, X, Trash2, Plus, LogOut, Search, AlertCircle, Edit, BarChart3, TrendingUp, Bell, Filter, Download, Mail, Phone } from 'lucide-react';

const initialData = {
  businesses: [
    { id: 1, name: "Elite Barber Shop", address: "123 Main St", phone: "555-0100" },
    { id: 2, name: "Style Studio", address: "456 Oak Ave", phone: "555-0200" }
  ],
  services: [
    { id: 1, businessId: 1, name: "Haircut", duration: 30, price: 35 },
    { id: 2, businessId: 1, name: "Beard Trim", duration: 15, price: 20 },
    { id: 3, businessId: 2, name: "Hair Styling", duration: 45, price: 50 }
  ],
  agents: [
    { id: 1, businessId: 1, name: "John Smith", email: "john@elite.com", workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] },
    { id: 2, businessId: 2, name: "Sarah Williams", email: "sarah@style.com", workingDays: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] }
  ],
  appointments: [],
  users: [
    { id: 1, email: "admin@app.com", password: "admin123", role: "admin", name: "Admin User" },
    { id: 2, email: "owner@elite.com", password: "owner123", role: "business_owner", name: "Elite Owner", businessIds: [1] },
    { id: 3, email: "john@elite.com", password: "agent123", role: "agent", name: "John Smith", agentId: 1, businessId: 1 }
  ],
  availability: [],
  unavailabilityRequests: []
};

const BookingApp = () => {
  const [data, setData] = useState(initialData);
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [loginError, setLoginError] = useState('');
  const [bookingFlow, setBookingFlow] = useState({
    step: 1, business: null, services: [], agent: null, date: null, time: null,
    customer: { name: '', email: '', phone: '' }
  });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [lookupForm, setLookupForm] = useState({ email: '', phone: '' });
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('');
  const [modalForm, setModalForm] = useState({});
  const [availabilityView, setAvailabilityView] = useState({
    selectedAgent: null,
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    showModal: false,
    startTime: '09:00',
    endTime: '17:00',
    selectedDays: []
  });
  const [unavailabilityForm, setUnavailabilityForm] = useState({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '17:00',
    reason: '',
    selectedDays: []
  });
  const [selectedDays, setSelectedDays] = useState([]);
  const [businessSearchQuery, setBusinessSearchQuery] = useState('');
  const [selectedBusinessView, setSelectedBusinessView] = useState(null);
  const [appointmentFilter, setAppointmentFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [showNotifications, setShowNotifications] = useState(false);
  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  useEffect(() => {
    const loadData = async () => {
      try {
        const stored = await window.storage.get('vallura-app-data');
        if (stored && stored.value) {
          setData(JSON.parse(stored.value));
        }
      } catch (error) {
        console.log('No stored data found, using initial data');
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const saveData = async () => {
      try {
        await window.storage.set('vallura-app-data', JSON.stringify(data));
      } catch (error) {
        console.error('Error saving data:', error);
      }
    };
    saveData();
  }, [data]);

  const handleLogin = () => {
    setLoginError('');
    if (!loginForm.email || !loginForm.password) {
      setLoginError('Please enter both email and password');
      return;
    }
    const user = data.users.find(u => u.email === loginForm.email && u.password === loginForm.password);
    if (user) {
      setCurrentUser(user);
      setView('dashboard');
      setLoginForm({ email: '', password: '' });
    } else {
      setLoginError('Invalid email or password');
    }
  };

  const goHome = () => {
    setView('home');
    setCurrentUser(null);
    setBookingFlow({ step: 1, business: null, services: [], agent: null, date: null, time: null, customer: { name: '', email: '', phone: '' }});
  };

  const generateTimeSlots = (date, agentId) => {
    const slots = [];
    const agent = data.agents.find(a => a.id === agentId);
    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
    
    if (!agent?.workingDays?.includes(dayName)) {
      return [];
    }

    const avail = data.availability.find(a => a.agentId === agentId && a.date === date) || { startTime: '09:00', endTime: '17:00' };
    const startH = parseInt(avail.startTime.split(':')[0]);
    const endH = parseInt(avail.endTime.split(':')[0]);
    
    for (let h = startH; h < endH; h++) {
      for (let m = 0; m < 60; m += 30) {
        const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        const isBooked = data.appointments.some(apt => 
          apt.agentId === agentId && apt.date === date && apt.time === time && apt.status !== 'cancelled'
        );
        const isUnavailable = data.unavailabilityRequests.some(u => {
          if (u.agentId !== agentId || u.status !== 'approved') return false;
          if (date < u.startDate || date > u.endDate) return false;
          if (u.selectedDays && u.selectedDays.length > 0 && !u.selectedDays.includes(dayName)) return false;
          return time >= u.startTime && time < u.endTime;
        });
        if (!isBooked && !isUnavailable) slots.push(time);
      }
    }
    return slots;
  };

  const setAgentAvailability = () => {
    if (!availabilityView.selectedAgent) {
      alert('Please select an agent');
      return;
    }
    const startD = new Date(availabilityView.startDate);
    const endD = new Date(availabilityView.endDate);
    const newAvails = [];
    
    for (let d = new Date(startD); d <= endD; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
      
      if (!availabilityView.selectedDays || availabilityView.selectedDays.length === 0 || availabilityView.selectedDays.includes(dayName)) {
        newAvails.push({
          id: data.availability.length + newAvails.length + 1,
          agentId: availabilityView.selectedAgent,
          date: dateStr,
          startTime: availabilityView.startTime,
          endTime: availabilityView.endTime
        });
      }
    }
    
    setData(p => ({
      ...p,
      availability: [
        ...p.availability.filter(a => {
          const inRange = new Date(a.date) >= startD && new Date(a.date) <= endD;
          return !(a.agentId === availabilityView.selectedAgent && inRange);
        }),
        ...newAvails
      ]
    }));
    alert('Availability set successfully');
    setAvailabilityView(p => ({ ...p, showModal: false, selectedDays: [] }));
  };

  const submitUnavailabilityRequest = () => {
    if (!unavailabilityForm.reason) {
      alert('Please provide a reason');
      return;
    }
    if (unavailabilityForm.startDate > unavailabilityForm.endDate) {
      alert('Start date must be before end date');
      return;
    }
    const newReq = {
      id: data.unavailabilityRequests.length + 1,
      agentId: currentUser.agentId,
      startDate: unavailabilityForm.startDate,
      endDate: unavailabilityForm.endDate,
      startTime: unavailabilityForm.startTime,
      endTime: unavailabilityForm.endTime,
      reason: unavailabilityForm.reason,
      selectedDays: unavailabilityForm.selectedDays || [],
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    setData(p => ({ ...p, unavailabilityRequests: [...p.unavailabilityRequests, newReq] }));
    alert('Request submitted for approval');
    setUnavailabilityForm({ 
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date().toISOString().split('T')[0],
      startTime: '09:00', 
      endTime: '17:00', 
      reason: '',
      selectedDays: []
    });
  };

  const getAnalytics = () => {
    const now = new Date();
    const thisMonth = data.appointments.filter(apt => {
      const aptDate = new Date(apt.date);
      return aptDate.getMonth() === now.getMonth() && aptDate.getFullYear() === now.getFullYear();
    });

    let businessFilter = [];
    if (currentUser.role === 'business_owner') {
      businessFilter = data.appointments.filter(apt => currentUser.businessIds?.includes(apt.businessId));
    } else if (currentUser.role === 'agent') {
      businessFilter = data.appointments.filter(apt => apt.agentId === currentUser.agentId);
    } else {
      businessFilter = data.appointments;
    }

    const totalRevenue = businessFilter.reduce((sum, apt) => {
      if (apt.status === 'confirmed' || apt.status === 'pending') {
        const services = apt.serviceIds.map(sid => data.services.find(s => s.id === sid)).filter(s => s);
        return sum + services.reduce((s, srv) => s + srv.price, 0);
      }
      return sum;
    }, 0);

    return {
      totalAppointments: businessFilter.length,
      thisMonth: thisMonth.length,
      pending: businessFilter.filter(a => a.status === 'pending').length,
      confirmed: businessFilter.filter(a => a.status === 'confirmed').length,
      cancelled: businessFilter.filter(a => a.status === 'cancelled').length,
      totalRevenue: totalRevenue
    };
  };

  const getNotifications = () => {
    const notifications = [];
    
    if (currentUser && currentUser.role === 'agent') {
      const pendingApts = data.appointments.filter(apt => 
        apt.agentId === currentUser.agentId && apt.status === 'pending'
      );
      notifications.push(...pendingApts.map(apt => ({
        type: 'appointment',
        message: `New appointment request for ${apt.date} at ${apt.time}`,
        data: apt
      })));
    }

    if (currentUser && currentUser.role === 'business_owner') {
      const pendingRequests = data.unavailabilityRequests.filter(r => 
        data.agents.some(a => a.id === r.agentId && currentUser.businessIds?.includes(a.businessId)) && 
        r.status === 'pending'
      );
      notifications.push(...pendingRequests.map(req => ({
        type: 'timeoff',
        message: `Time off request from ${data.agents.find(a => a.id === req.agentId)?.name}`,
        data: req
      })));
    }

    return notifications;
  };

  const exportAppointments = () => {
    let appointments = data.appointments;
    
    if (currentUser.role === 'business_owner') {
      appointments = appointments.filter(apt => currentUser.businessIds?.includes(apt.businessId));
    } else if (currentUser.role === 'agent') {
      appointments = appointments.filter(apt => apt.agentId === currentUser.agentId);
    }

    const csv = [
      ['Date', 'Time', 'Business', 'Agent', 'Customer', 'Email', 'Phone', 'Services', 'Status', 'Total'],
      ...appointments.map(apt => {
        const business = data.businesses.find(b => b.id === apt.businessId);
        const agent = data.agents.find(a => a.id === apt.agentId);
        const services = apt.serviceIds.map(sid => data.services.find(s => s.id === sid)).filter(s => s);
        const total = services.reduce((sum, s) => sum + s.price, 0);
        return [
          apt.date,
          apt.time,
          business?.name || '',
          agent?.name || '',
          apt.customer.name,
          apt.customer.email,
          apt.customer.phone,
          services.map(s => s.name).join('; '),
          apt.status,
          total
        ];
      })
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `appointments-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const filteredAppointments = () => {
    let apts = data.appointments.filter(apt => {
      if (currentUser.role === 'admin') return true;
      if (currentUser.role === 'business_owner') return currentUser.businessIds?.includes(apt.businessId);
      if (currentUser.role === 'agent') return apt.agentId === currentUser.agentId;
      return false;
    });

    if (appointmentFilter !== 'all') {
      apts = apts.filter(apt => apt.status === appointmentFilter);
    }

    if (dateFilter === 'today') {
      const today = new Date().toISOString().split('T')[0];
      apts = apts.filter(apt => apt.date === today);
    } else if (dateFilter === 'week') {
      const today = new Date();
      const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      apts = apts.filter(apt => {
        const aptDate = new Date(apt.date);
        return aptDate >= today && aptDate <= weekFromNow;
      });
    } else if (dateFilter === 'month') {
      const today = new Date();
      apts = apts.filter(apt => {
        const aptDate = new Date(apt.date);
        return aptDate.getMonth() === today.getMonth() && aptDate.getFullYear() === today.getFullYear();
      });
    }

    return apts.sort((a, b) => {
      const dateA = new Date(`${a.date} ${a.time}`);
      const dateB = new Date(`${b.date} ${b.time}`);
      return dateA - dateB;
    });
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="bg-gradient-to-r from-rose-300 to-pink-200 text-stone-800 p-4 shadow-lg">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <button onClick={goHome} className="flex items-center gap-3 hover:opacity-80">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-md">
              <svg width="40" height="40" viewBox="0 0 200 200">
                <g transform="translate(100, 100)">
                  <path d="M -20 10 Q -25 -5 -15 -20 L -10 -25 L 0 -15 L 5 -20 Q 10 -25 15 -15 Q 20 0 10 15 L 0 5 Z" 
                        fill="#D4A5A5" opacity="0.9"/>
                  <path d="M -25 5 Q -30 -2 -28 -10 L -25 -15 Q -20 -18 -15 -12 L -18 -5 Q -22 0 -25 5 Z" 
                        fill="#D4A5A5" opacity="0.7"/>
                  <path d="M 0 5 L -5 25 Q -8 35 -5 40 L 0 45 L 5 40 Q 8 35 5 25 L 0 5 Z" 
                        fill="#D4A5A5" opacity="0.6"/>
                </g>
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold">VALLURA</h1>
              {currentUser && (
                <p className="text-xs text-stone-700">
                  {currentUser.name}
                  {currentUser.role === 'business_owner' && currentUser.businessIds && 
                    ` - ${currentUser.businessIds.map(bid => data.businesses.find(b => b.id === bid)?.name).filter(n => n).join(', ')}`
                  }
                  {currentUser.role === 'agent' && currentUser.businessId && 
                    ` - ${data.businesses.find(b => b.id === currentUser.businessId)?.name}`
                  }
                </p>
              )}
            </div>
          </button>
          <div className="flex items-center gap-3">
            {currentUser && (
              <div className="relative">
                <button onClick={() => setShowNotifications(!showNotifications)} className="relative p-2 hover:bg-white/20 rounded-full">
                  <Bell size={24} />
                  {getNotifications().length > 0 && (
                    <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {getNotifications().length}
                    </span>
                  )}
                </button>
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border z-50 max-h-96 overflow-auto">
                    <div className="p-3 border-b font-semibold">Notifications</div>
                    {getNotifications().length === 0 ? (
                      <p className="p-4 text-center text-stone-500">No new notifications</p>
                    ) : (
                      getNotifications().map((notif, idx) => (
                        <div key={idx} className="p-3 border-b hover:bg-stone-50">
                          <p className="text-sm">{notif.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
            {!currentUser && view !== 'login' && (
              <button onClick={() => setView('login')} className="bg-white text-rose-400 px-4 py-2 rounded border border-rose-300">
                Staff Login
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {view === 'home' && !currentUser && (
          <div className="space-y-6">
            <div className="text-center space-y-4">
              <h2 className="text-3xl font-bold text-stone-800">Book Your Appointment</h2>
              <p className="text-stone-600">Professional services at your fingertips</p>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <button onClick={() => setView('booking')} className="p-8 bg-white border-2 border-rose-300 rounded-lg hover:bg-rose-50 transition">
                <Calendar className="mx-auto mb-3 text-rose-400" size={48} />
                <h3 className="text-xl font-semibold mb-2">New Booking</h3>
                <p className="text-stone-600">Schedule an appointment</p>
              </button>
              <button onClick={() => setView('lookup')} className="p-8 bg-white border-2 border-stone-300 rounded-lg hover:bg-stone-100 transition">
                <User className="mx-auto mb-3 text-stone-500" size={48} />
                <h3 className="text-xl font-semibold mb-2">My Appointments</h3>
                <p className="text-stone-600">View or manage bookings</p>
              </button>
            </div>
          </div>
        )}

        {view === 'booking' && (
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <div className="mb-4">
              <div className="flex items-center gap-2 text-sm text-stone-600">
                <span className={bookingFlow.step >= 1 ? 'text-rose-400 font-semibold' : ''}>Business</span>
                <span>→</span>
                <span className={bookingFlow.step >= 2 ? 'text-rose-400 font-semibold' : ''}>Services</span>
                <span>→</span>
                <span className={bookingFlow.step >= 3 ? 'text-rose-400 font-semibold' : ''}>Professional</span>
                <span>→</span>
                <span className={bookingFlow.step >= 4 ? 'text-rose-400 font-semibold' : ''}>Date</span>
                <span>→</span>
                <span className={bookingFlow.step >= 5 ? 'text-rose-400 font-semibold' : ''}>Time</span>
                <span>→</span>
                <span className={bookingFlow.step >= 6 ? 'text-rose-400 font-semibold' : ''}>Confirm</span>
              </div>
            </div>

            {bookingFlow.step === 1 && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Select Business</h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" size={20} />
                  <input type="text" placeholder="Search..." value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border rounded-lg" />
                </div>
                <div className="grid gap-4">
                  {data.businesses.filter(b => 
                    b.name.toLowerCase().includes(searchQuery.toLowerCase())
                  ).map(b => (
                    <div key={b.id} onClick={() => setBookingFlow(p => ({ ...p, business: b, step: 2 }))}
                      className="p-4 border rounded-lg hover:border-rose-400 cursor-pointer transition hover:shadow-md">
                      <h3 className="font-semibold text-lg">{b.name}</h3>
                      <p className="text-sm text-stone-600">{b.address}</p>
                      <p className="text-sm text-stone-500">{b.phone}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {bookingFlow.step === 2 && (
              <div className="space-y-4">
                <button onClick={() => setBookingFlow(p => ({ ...p, step: 1 }))} className="text-rose-400 hover:underline">← Back</button>
                <h2 className="text-2xl font-bold">Select Service(s)</h2>
                <div className="space-y-2">
                  {data.services.filter(s => s.businessId === bookingFlow.business.id).map(s => (
                    <div key={s.id} onClick={() => {
                      const isSelected = bookingFlow.services.find(srv => srv.id === s.id);
                      setBookingFlow(p => ({
                        ...p,
                        services: isSelected ? p.services.filter(srv => srv.id !== s.id) : [...p.services, s]
                      }));
                    }} className={`p-4 border rounded-lg cursor-pointer transition ${
                      bookingFlow.services.find(srv => srv.id === s.id) ? 'border-rose-400 bg-rose-50' : 'hover:border-rose-300'
                    }`}>
                      <div className="flex justify-between">
                        <div>
                          <h3 className="font-semibold">{s.name}</h3>
                          <p className="text-sm text-stone-600"><Clock size={14} className="inline" /> {s.duration} min • ${s.price}</p>
                        </div>
                        {bookingFlow.services.find(srv => srv.id === s.id) && <Check className="text-rose-400" />}
                      </div>
                    </div>
                  ))}
                </div>
                {bookingFlow.services.length > 0 && (
                  <button onClick={() => setBookingFlow(p => ({ ...p, step: 3 }))}
                    className="w-full bg-rose-400 text-white py-3 rounded-lg hover:bg-rose-500 transition">Continue</button>
                )}
              </div>
            )}

            {bookingFlow.step === 3 && (
              <div className="space-y-4">
                <button onClick={() => setBookingFlow(p => ({ ...p, step: 2 }))} className="text-rose-400 hover:underline">← Back</button>
                <h2 className="text-2xl font-bold">Select Professional</h2>
                <div className="grid gap-4">
                  {data.agents.filter(a => a.businessId === bookingFlow.business.id).map(a => (
                    <div key={a.id} onClick={() => setBookingFlow(p => ({ ...p, agent: a, step: 4 }))}
                      className="p-4 border rounded-lg hover:border-rose-400 cursor-pointer transition hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center">
                          <User className="text-rose-400" />
                        </div>
                        <div>
                          <h3 className="font-semibold">{a.name}</h3>
                          <p className="text-sm text-stone-600">{a.email}</p>
                          {a.workingDays && <p className="text-xs text-stone-500">{a.workingDays.join(', ')}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {bookingFlow.step === 4 && (
              <div className="space-y-4">
                <button onClick={() => setBookingFlow(p => ({ ...p, step: 3 }))} className="text-rose-400 hover:underline">← Back</button>
                <h2 className="text-2xl font-bold">Select Date</h2>
                <input type="date" min={new Date().toISOString().split('T')[0]} value={bookingFlow.date || ''}
                  onChange={(e) => setBookingFlow(p => ({ ...p, date: e.target.value, step: 5 }))}
                  className="w-full p-3 border rounded-lg" />
              </div>
            )}

            {bookingFlow.step === 5 && bookingFlow.date && (
              <div className="space-y-4">
                <button onClick={() => setBookingFlow(p => ({ ...p, step: 4, date: null }))} className="text-rose-400 hover:underline">← Back</button>
                <h2 className="text-2xl font-bold">Select Time</h2>
                {generateTimeSlots(bookingFlow.date, bookingFlow.agent.id).length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {generateTimeSlots(bookingFlow.date, bookingFlow.agent.id).map(slot => (
                      <button key={slot} onClick={() => setBookingFlow(p => ({ ...p, time: slot, step: 6 }))}
                        className="p-3 border rounded-lg hover:border-rose-400 hover:bg-rose-50 transition">{slot}</button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <AlertCircle className="mx-auto text-yellow-600 mb-2" size={48} />
                    <p className="font-semibold">No time slots available</p>
                    <p className="text-sm text-stone-600">Please select another date</p>
                  </div>
                )}
              </div>
            )}

            {bookingFlow.step === 6 && (
              <div className="space-y-4">
                <button onClick={() => setBookingFlow(p => ({ ...p, step: 5, time: null }))} className="text-rose-400 hover:underline">← Back</button>
                <h2 className="text-2xl font-bold">Your Information</h2>
                <input type="text" placeholder="Full Name" value={bookingFlow.customer.name}
                  onChange={(e) => setBookingFlow(p => ({ ...p, customer: { ...p.customer, name: e.target.value }}))}
                  className="w-full p-3 border rounded-lg" />
                <input type="email" placeholder="Email" value={bookingFlow.customer.email}
                  onChange={(e) => setBookingFlow(p => ({ ...p, customer: { ...p.customer, email: e.target.value }}))}
                  className="w-full p-3 border rounded-lg" />
                <input type="tel" placeholder="Phone" value={bookingFlow.customer.phone}
                  onChange={(e) => setBookingFlow(p => ({ ...p, customer: { ...p.customer, phone: e.target.value }}))}
                  className="w-full p-3 border rounded-lg" />
                <div className="bg-stone-50 p-4 rounded-lg">
                  <h3 className="font-semibold mb-2">Booking Summary</h3>
                  <p><strong>Business:</strong> {bookingFlow.business.name}</p>
                  <p><strong>Services:</strong> {bookingFlow.services.map(s => s.name).join(', ')}</p>
                  <p><strong>Professional:</strong> {bookingFlow.agent.name}</p>
                  <p><strong>Date:</strong> {bookingFlow.date} at {bookingFlow.time}</p>
                  <p><strong>Total:</strong> ${bookingFlow.services.reduce((sum, s) => sum + s.price, 0)}</p>
                </div>
                <button onClick={() => {
                  if (!bookingFlow.customer.name || !bookingFlow.customer.email || !bookingFlow.customer.phone) {
                    alert('Please fill all fields');
                    return;
                  }
                  setData(p => ({
                    ...p,
                    appointments: [...p.appointments, {
                      id: p.appointments.length + 1,
                      businessId: bookingFlow.business.id,
                      serviceIds: bookingFlow.services.map(s => s.id),
                      agentId: bookingFlow.agent.id,
                      date: bookingFlow.date,
                      time: bookingFlow.time,
                      customer: bookingFlow.customer,
                      status: 'pending',
                      createdAt: new Date().toISOString()
                    }]
                  }));
                  alert('Booking confirmed!');
                  setBookingFlow({ step: 1, business: null, services: [], agent: null, date: null, time: null, customer: { name: '', email: '', phone: '' }});
                  setView('home');
                }} className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition">Confirm Booking</button>
              </div>
            )}
          </div>
        )}

        {view === 'lookup' && (
          <div className="bg-white p-6 rounded-lg shadow-lg space-y-4">
            <button onClick={() => setView('home')} className="text-rose-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">Lookup Appointments</h2>
            <input type="email" placeholder="Email" value={lookupForm.email}
              onChange={(e) => setLookupForm(p => ({ ...p, email: e.target.value }))}
              className="w-full p-3 border rounded-lg" />
            <input type="tel" placeholder="Phone Number" value={lookupForm.phone}
              onChange={(e) => setLookupForm(p => ({ ...p, phone: e.target.value }))}
              className="w-full p-3 border rounded-lg" />
            <div className="space-y-3 mt-6">
              {data.appointments.filter(apt => 
                apt.customer.email === lookupForm.email || apt.customer.phone === lookupForm.phone
              ).map(apt => {
                const business = data.businesses.find(b => b.id === apt.businessId);
                const agent = data.agents.find(a => a.id === apt.agentId);
                const services = apt.serviceIds.map(sid => data.services.find(s => s.id === sid)).filter(s => s);
                return (
                  <div key={apt.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between">
                      <div>
                        <p className="font-semibold">{business?.name}</p>
                        <p className="text-sm text-stone-600">{services.map(s => s.name).join(', ')}</p>
                        <p className="text-sm text-stone-600">{agent?.name} - {apt.date} at {apt.time}</p>
                        <span className={`inline-block mt-2 px-2 py-1 rounded text-xs ${
                          apt.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          apt.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>{apt.status}</span>
                      </div>
                      {apt.status !== 'cancelled' && (
                        <button onClick={() => {
                          const aptTime = new Date(`${apt.date} ${apt.time}`);
                          const now = new Date();
                          if ((aptTime - now) / (1000 * 60 * 60) < 1) {
                            alert('Cannot cancel less than 1 hour before');
                            return;
                          }
                          setData(p => ({
                            ...p,
                            appointments: p.appointments.map(a => a.id === apt.id ? { ...a, status: 'cancelled' } : a)
                          }));
                          alert('Cancelled!');
                        }} className="text-red-600 text-sm hover:underline">Cancel</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'login' && (
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-md mx-auto space-y-4">
            <button onClick={() => setView('home')} className="text-rose-400 hover:underline">← Back</button>
            <h2 className="text-2xl font-bold">Staff Login</h2>
            {loginError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex gap-2">
                <AlertCircle className="text-red-600" size={20} />
                <p className="text-red-800 text-sm">{loginError}</p>
              </div>
            )}
            <input type="email" placeholder="Email" value={loginForm.email}
              onChange={(e) => setLoginForm(p => ({ ...p, email: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              className="w-full p-3 border rounded-lg" />
            <input type="password" placeholder="Password" value={loginForm.password}
              onChange={(e) => setLoginForm(p => ({ ...p, password: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              className="w-full p-3 border rounded-lg" />
            <button onClick={handleLogin} className="w-full bg-rose-400 text-white py-3 rounded-lg hover:bg-rose-500 transition">Login</button>
            <div className="p-4 bg-stone-50 rounded text-sm">
              <p className="font-semibold mb-2">Demo Credentials:</p>
              <p>Admin: admin@app.com / admin123</p>
              <p>Owner: owner@elite.com / owner123</p>
              <p>Agent: john@elite.com / agent123</p>
            </div>
          </div>
        )}

        {currentUser && view === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Dashboard - {currentUser.role.replace('_', ' ').toUpperCase()}</h2>
              <button onClick={goHome} className="text-rose-400 flex items-center gap-2 hover:underline">
                <LogOut size={20} /> Logout
              </button>
            </div>

            {/* Analytics */}
            {(currentUser.role === 'admin' || currentUser.role === 'business_owner' || currentUser.role === 'agent') && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 text-stone-600 mb-2">
                    <Calendar size={20} />
                    <p className="text-sm">Total Appointments</p>
                  </div>
                  <p className="text-2xl font-bold">{getAnalytics().totalAppointments}</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 text-yellow-600 mb-2">
                    <Clock size={20} />
                    <p className="text-sm">Pending</p>
                  </div>
                  <p className="text-2xl font-bold">{getAnalytics().pending}</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 text-green-600 mb-2">
                    <Check size={20} />
                    <p className="text-sm">Confirmed</p>
                  </div>
                  <p className="text-2xl font-bold">{getAnalytics().confirmed}</p>
                </div>
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 text-rose-600 mb-2">
                    <TrendingUp size={20} />
                    <p className="text-sm">Revenue</p>
                  </div>
                  <p className="text-2xl font-bold">${getAnalytics().totalRevenue}</p>
                </div>
              </div>
            )}

            {/* Agent Time Off Request */}
            {currentUser.role === 'agent' && (
              <div className="bg-white p-6 rounded-lg border">
                <h3 className="text-xl font-semibold mb-4">Request Time Off</h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Start Date</label>
                      <input type="date" value={unavailabilityForm.startDate} min={new Date().toISOString().split('T')[0]}
                        onChange={(e) => {
                          setUnavailabilityForm(p => ({ ...p, startDate: e.target.value }));
                          if (e.target.value > unavailabilityForm.endDate) {
                            setUnavailabilityForm(p => ({ ...p, endDate: e.target.value }));
                          }
                        }}
                        className="w-full p-2 border rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">End Date</label>
                      <input type="date" value={unavailabilityForm.endDate} min={unavailabilityForm.startDate}
                        onChange={(e) => setUnavailabilityForm(p => ({ ...p, endDate: e.target.value }))}
                        className="w-full p-2 border rounded-lg" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Start Time</label>
                      <input type="time" value={unavailabilityForm.startTime}
                        onChange={(e) => setUnavailabilityForm(p => ({ ...p, startTime: e.target.value }))}
                        className="w-full p-2 border rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">End Time</label>
                      <input type="time" value={unavailabilityForm.endTime}
                        onChange={(e) => setUnavailabilityForm(p => ({ ...p, endTime: e.target.value }))}
                        className="w-full p-2 border rounded-lg" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Select Days (Optional)</label>
                    <div className="grid grid-cols-2 gap-2">
                      {weekDays.map(day => (
                        <label key={day} className="flex items-center gap-2 p-2 border rounded cursor-pointer hover:bg-stone-50">
                          <input type="checkbox" 
                            checked={unavailabilityForm.selectedDays?.includes(day)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setUnavailabilityForm(p => ({ ...p, selectedDays: [...(p.selectedDays || []), day] }));
                              } else {
                                setUnavailabilityForm(p => ({ ...p, selectedDays: p.selectedDays.filter(d => d !== day) }));
                              }
                            }}
                          />
                          <span className="text-sm">{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <textarea value={unavailabilityForm.reason} placeholder="Reason for time off..."
                    onChange={(e) => setUnavailabilityForm(p => ({ ...p, reason: e.target.value }))}
                    className="w-full p-2 border rounded-lg" rows="3" />
                  <button onClick={submitUnavailabilityRequest} className="w-full bg-rose-400 text-white py-2 rounded-lg hover:bg-rose-500 transition">
                    Submit Request
                  </button>
                </div>
                <div className="mt-6">
                  <h4 className="font-semibold mb-3">My Requests</h4>
                  {data.unavailabilityRequests.filter(r => r.agentId === currentUser.agentId).map(req => (
                    <div key={req.id} className="p-3 border rounded-lg mb-2">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-semibold">{req.startDate} to {req.endDate}</p>
                          <p className="text-sm text-stone-600">{req.startTime} - {req.endTime}</p>
                          {req.selectedDays && req.selectedDays.length > 0 && <p className="text-xs text-stone-500">{req.selectedDays.join(', ')}</p>}
                          <p className="text-sm text-stone-600">{req.reason}</p>
                        </div>
                        <span className={`px-2 py-1 rounded text-xs h-fit ${
                          req.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          req.status === 'approved' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>{req.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Business Owner Views */}
            {currentUser.role === 'business_owner' && (
              <>
                <div className="bg-white p-6 rounded-lg border">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold">My Businesses</h3>
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" size={16} />
                      <input
                        type="text"
                        placeholder="Search businesses..."
                        value={businessSearchQuery}
                        onChange={(e) => setBusinessSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    {data.businesses.filter(b => 
                      currentUser.businessIds?.includes(b.id) &&
                      (b.name.toLowerCase().includes(businessSearchQuery.toLowerCase()) ||
                       b.address.toLowerCase().includes(businessSearchQuery.toLowerCase()))
                    ).map(b => (
                      <div key={b.id} className="p-4 border rounded-lg">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-semibold text-lg">{b.name}</p>
                            <p className="text-sm text-stone-600">{b.address} • {b.phone}</p>
                            <div className="mt-2 flex gap-4 text-sm">
                              <span className="text-stone-600">
                                {data.agents.filter(a => a.businessId === b.id).length} Professionals
                              </span>
                              <span className="text-stone-600">
                                {data.services.filter(s => s.businessId === b.id).length} Services
                              </span>
                              <span className="text-stone-600">
                                {data.appointments.filter(a => a.businessId === b.id).length} Appointments
                              </span>
                            </div>
                          </div>
                          <button 
                            onClick={() => setSelectedBusinessView(selectedBusinessView === b.id ? null : b.id)}
                            className="text-rose-400 hover:text-rose-600 text-sm"
                          >
                            {selectedBusinessView === b.id ? 'Hide Details' : 'View Details'}
                          </button>
                        </div>
                        {selectedBusinessView === b.id && (
                          <div className="mt-4 pt-4 border-t space-y-4">
                            <div>
                              <h4 className="font-semibold mb-2">Services</h4>
                              <div className="grid grid-cols-2 gap-2">
                                {data.services.filter(s => s.businessId === b.id).map(s => (
                                  <div key={s.id} className="p-2 bg-stone-50 rounded text-sm">
                                    <p className="font-medium">{s.name}</p>
                                    <p className="text-xs text-stone-600">{s.duration} min • ${s.price}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div>
                              <h4 className="font-semibold mb-2">Professionals</h4>
                              <div className="space-y-2">
                                {data.agents.filter(a => a.businessId === b.id).map(a => (
                                  <div key={a.id} className="p-2 bg-stone-50 rounded text-sm flex justify-between">
                                    <div>
                                      <p className="font-medium">{a.name}</p>
                                      <p className="text-xs text-stone-600">{a.email}</p>
                                      {a.workingDays && <p className="text-xs text-stone-500">{a.workingDays.join(', ')}</p>}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border">
                  <h3 className="text-xl font-semibold mb-4">Professional Calendar (7 Days)</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-2">Professional</th>
                          {[0, 1, 2, 3, 4, 5, 6].map(offset => {
                            const date = new Date();
                            date.setDate(date.getDate() + offset);
                            return (
                              <th key={offset} className="text-center p-2">
                                <div>{date.toLocaleDateString('en', { weekday: 'short' })}</div>
                                <div className="text-xs text-stone-500">{date.getDate()}</div>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {data.agents.filter(a => currentUser.businessIds?.includes(a.businessId)).map(agent => (
                          <tr key={agent.id} className="border-b">
                            <td className="p-2 font-medium">{agent.name}</td>
                            {[0, 1, 2, 3, 4, 5, 6].map(offset => {
                              const date = new Date();
                              date.setDate(date.getDate() + offset);
                              const dateStr = date.toISOString().split('T')[0];
                              const slots = generateTimeSlots(dateStr, agent.id);
                              const appointments = data.appointments.filter(apt => 
                                apt.agentId === agent.id && apt.date === dateStr && apt.status !== 'cancelled'
                              );
                              return (
                                <td key={offset} className="text-center p-2">
                                  <div className={`text-xs p-1 rounded ${
                                    slots.length === 0 ? 'bg-red-100 text-red-800' :
                                    appointments.length > 0 ? 'bg-yellow-100 text-yellow-800' :
                                    'bg-green-100 text-green-800'
                                  }`}>
                                    {slots.length === 0 ? 'Unavailable' :
                                     appointments.length > 0 ? `${appointments.length} apt` :
                                     `${slots.length} slots`}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border">
                  <h3 className="text-xl font-semibold mb-4">Set Agent Availability</h3>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Select Agent</label>
                    <select value={availabilityView.selectedAgent || ''}
                      onChange={(e) => setAvailabilityView(p => ({ ...p, selectedAgent: parseInt(e.target.value) }))}
                      className="w-full p-2 border rounded-lg">
                      <option value="">Choose an agent...</option>
                      {data.agents.filter(a => currentUser.businessIds?.includes(a.businessId)).map(a => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  {availabilityView.selectedAgent && (
                    <button onClick={() => setAvailabilityView(p => ({ ...p, showModal: true }))}
                      className="w-full bg-rose-400 text-white py-2 rounded-lg hover:bg-rose-500 transition">
                      Set Working Hours
                    </button>
                  )}
                  {availabilityView.showModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                      <div className="bg-white rounded-lg p-6 max-w-md w-full space-y-4">
                        <h3 className="text-xl font-bold">Set Working Hours</h3>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium mb-1">Start Date</label>
                            <input type="date" value={availabilityView.startDate} min={new Date().toISOString().split('T')[0]}
                              onChange={(e) => {
                                setAvailabilityView(p => ({ ...p, startDate: e.target.value }));
                                if (e.target.value > availabilityView.endDate) {
                                  setAvailabilityView(p => ({ ...p, endDate: e.target.value }));
                                }
                              }}
                              className="w-full p-2 border rounded-lg" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium mb-1">End Date</label>
                            <input type="date" value={availabilityView.endDate} min={availabilityView.startDate}
                              onChange={(e) => setAvailabilityView(p => ({ ...p, endDate: e.target.value }))}
                              className="w-full p-2 border rounded-lg" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-2">Select Working Days (Optional)</label>
                          <div className="grid grid-cols-2 gap-2">
                            {weekDays.map(day => (
                              <label key={day} className="flex items-center gap-2 p-2 border rounded cursor-pointer hover:bg-stone-50">
                                <input type="checkbox" 
                                  checked={availabilityView.selectedDays?.includes(day)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setAvailabilityView(p => ({ ...p, selectedDays: [...(p.selectedDays || []), day] }));
                                    } else {
                                      setAvailabilityView(p => ({ ...p, selectedDays: p.selectedDays?.filter(d => d !== day) || [] }));
                                    }
                                  }}
                                />
                                <span className="text-sm">{day}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium mb-1">Start Time</label>
                            <input type="time" value={availabilityView.startTime}
                              onChange={(e) => setAvailabilityView(p => ({ ...p, startTime: e.target.value }))}
                              className="w-full p-2 border rounded-lg" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium mb-1">End Time</label>
                            <input type="time" value={availabilityView.endTime}
                              onChange={(e) => setAvailabilityView(p => ({ ...p, endTime: e.target.value }))}
                              className="w-full p-2 border rounded-lg" />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={setAgentAvailability} className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition">Save</button>
                          <button onClick={() => setAvailabilityView(p => ({ ...p, showModal: false }))}
                            className="flex-1 bg-stone-300 py-2 rounded-lg hover:bg-stone-400 transition">Cancel</button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white p-6 rounded-lg border">
                  <h3 className="text-xl font-semibold mb-4">Pending Time Off Requests</h3>
                  {data.unavailabilityRequests.filter(r => 
                    data.agents.some(a => a.id === r.agentId && currentUser.businessIds?.includes(a.businessId)) && r.status === 'pending'
                  ).map(req => {
                    const agent = data.agents.find(a => a.id === req.agentId);
                    return (
                      <div key={req.id} className="p-4 border rounded-lg mb-2">
                        <div className="flex justify-between">
                          <div>
                            <p className="font-semibold">{agent?.name}</p>
                            <p className="text-sm text-stone-600">{req.startDate} to {req.endDate} • {req.startTime} - {req.endTime}</p>
                            {req.selectedDays && req.selectedDays.length > 0 && <p className="text-xs text-stone-500">{req.selectedDays.join(', ')}</p>}
                            <p className="text-sm text-stone-600 mt-1">{req.reason}</p>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => setData(p => ({
                              ...p, unavailabilityRequests: p.unavailabilityRequests.map(r => r.id === req.id ? { ...r, status: 'approved' } : r)
                            }))} className="p-2 bg-green-600 text-white rounded hover:bg-green-700"><Check size={16} /></button>
                            <button onClick={() => setData(p => ({
                              ...p, unavailabilityRequests: p.unavailabilityRequests.map(r => r.id === req.id ? { ...r, status: 'rejected' } : r)
                            }))} className="p-2 bg-red-600 text-white rounded hover:bg-red-700"><X size={16} /></button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {data.unavailabilityRequests.filter(r => 
                    data.agents.some(a => a.id === r.agentId && currentUser.businessIds?.includes(a.businessId)) && r.status === 'pending'
                  ).length === 0 && (
                    <p className="text-center text-stone-500 py-4">No pending requests</p>
                  )}
                </div>
              </>
            )}

            {/* Appointments Section */}
            <div className="bg-white p-6 rounded-lg border">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold">Appointments</h3>
                <div className="flex gap-2">
                  <select value={appointmentFilter} onChange={(e) => setAppointmentFilter(e.target.value)}
                    className="p-2 border rounded-lg text-sm">
                    <option value="all">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}
                    className="p-2 border rounded-lg text-sm">
                    <option value="all">All Time</option>
                    <option value="today">Today</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                  </select>
                  <button onClick={exportAppointments} className="p-2 border rounded-lg hover:bg-stone-50">
                    <Download size={20} />
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {filteredAppointments().map(apt => {
                  const business = data.businesses.find(b => b.id === apt.businessId);
                  const agent = data.agents.find(a => a.id === apt.agentId);
                  const services = apt.serviceIds.map(sid => data.services.find(s => s.id === sid)).filter(s => s);
                  return (
                    <div key={apt.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-semibold">{business?.name}</p>
                          <p className="text-sm text-stone-600">{services.map(s => s.name).join(', ')}</p>
                          <p className="text-sm text-stone-600">{agent?.name} - {apt.date} at {apt.time}</p>
                          <p className="text-sm text-stone-600">{apt.customer.name} - {apt.customer.email}</p>
                          <span className={`inline-block mt-2 px-2 py-1 rounded text-xs ${
                            apt.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                            apt.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                            'bg-red-100 text-red-800'
                          }`}>{apt.status}</span>
                        </div>
                        <div className="flex gap-2">
                          {apt.status === 'pending' && (currentUser.role === 'business_owner' || currentUser.role === 'admin') && (
                            <button onClick={() => setData(p => ({
                              ...p, appointments: p.appointments.map(a => a.id === apt.id ? { ...a, status: 'confirmed' } : a)
                            }))} className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 transition">Approve</button>
                          )}
                          {apt.status === 'pending' && currentUser.role === 'agent' && (
                            <>
                              <button onClick={() => setData(p => ({
                                ...p, appointments: p.appointments.map(a => a.id === apt.id ? { ...a, status: 'confirmed' } : a)
                              }))} className="p-2 bg-green-600 text-white rounded hover:bg-green-700"><Check size={16} /></button>
                              <button onClick={() => setData(p => ({
                                ...p, appointments: p.appointments.map(a => a.id === apt.id ? { ...a, status: 'rejected' } : a)
                              }))} className="p-2 bg-red-600 text-white rounded hover:bg-red-700"><X size={16} /></button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredAppointments().length === 0 && (
                  <p className="text-center text-stone-500 py-4">No appointments found</p>
                )}
              </div>
            </div>

            {/* Services Management */}
            {(currentUser.role === 'admin' || currentUser.role === 'business_owner') && (
              <div className="bg-white p-6 rounded-lg border">
                <div className="flex justify-between mb-4">
                  <h3 className="text-xl font-semibold">Services</h3>
                  <button onClick={() => {
                    setModalType('service');
                    setModalForm({ businessId: currentUser.businessIds?.[0] || '', name: '', duration: '', price: '' });
                    setShowModal(true);
                  }} className="bg-rose-400 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-rose-500 transition">
                    <Plus size={16} /> Add Service
                  </button>
                </div>
                <div className="space-y-2">
                  {data.services.filter(s => {
                    if (currentUser.role === 'admin') return true;
                    return currentUser.businessIds?.includes(s.businessId);
                  }).map(s => {
                    const business = data.businesses.find(b => b.id === s.businessId);
                    return (
                      <div key={s.id} className="flex justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-semibold">{s.name}</p>
                          <p className="text-sm text-stone-600">{s.duration} min • ${s.price}</p>
                          <p className="text-xs text-stone-500">{business?.name}</p>
                        </div>
                        <button onClick={() => {
                          if (window.confirm('Delete this service?')) {
                            setData(p => ({ ...p, services: p.services.filter(srv => srv.id !== s.id) }));
                          }
                        }} className="text-red-600 hover:text-red-800"><Trash2 size={16} /></button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Agents Management */}
            {(currentUser.role === 'admin' || currentUser.role === 'business_owner') && (
              <div className="bg-white p-6 rounded-lg border">
                <div className="flex justify-between mb-4">
                  <h3 className="text-xl font-semibold">Professionals</h3>
                  <button onClick={() => {
                    setModalType('agent');
                    setModalForm({ businessId: currentUser.businessIds?.[0] || '', name: '', email: '' });
                    setShowModal(true);
                  }} className="bg-rose-400 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-rose-500 transition">
                    <Plus size={16} /> Add Professional
                  </button>
                </div>
                <div className="space-y-2">
                  {data.agents.filter(a => {
                    if (currentUser.role === 'admin') return true;
                    return currentUser.businessIds?.includes(a.businessId);
                  }).map(a => {
                    const business = data.businesses.find(b => b.id === a.businessId);
                    return (
                      <div key={a.id} className="flex justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-semibold">{a.name}</p>
                          <p className="text-sm text-stone-600">{a.email}</p>
                          <p className="text-xs text-stone-500">{business?.name}</p>
                        </div>
                        <button onClick={() => {
                          if (window.confirm('Delete this agent?')) {
                            setData(p => ({ ...p, agents: p.agents.filter(ag => ag.id !== a.id) }));
                          }
                        }} className="text-red-600 hover:text-red-800"><Trash2 size={16} /></button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Businesses Management (Admin only) */}
            {currentUser.role === 'admin' && (
              <div className="bg-white p-6 rounded-lg border">
                <div className="flex justify-between mb-4">
                  <h3 className="text-xl font-semibold">Businesses</h3>
                  <button onClick={() => {
                    setModalType('business');
                    setModalForm({ name: '', address: '', phone: '' });
                    setShowModal(true);
                  }} className="bg-rose-400 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-rose-500 transition">
                    <Plus size={16} /> Add Business
                  </button>
                </div>
                <div className="space-y-2">
                  {data.businesses.map(b => (
                    <div key={b.id} className="flex justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-semibold">{b.name}</p>
                        <p className="text-sm text-stone-600">{b.address} • {b.phone}</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => {
                          setModalType('edit-business');
                          setModalForm({ id: b.id, name: b.name, address: b.address, phone: b.phone });
                          setShowModal(true);
                        }} className="text-rose-400 hover:text-rose-600"><Edit size={16} /></button>
                        <button onClick={() => {
                          if (window.confirm('Delete this business?')) {
                            setData(p => ({ ...p, businesses: p.businesses.filter(bus => bus.id !== b.id) }));
                          }
                        }} className="text-red-600 hover:text-red-800"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal for Adding/Editing Items */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h3 className="text-xl font-bold mb-4">
                {modalType === 'service' && 'Add Service'}
                {modalType === 'agent' && 'Add Professional'}
                {modalType === 'business' && 'Add Business'}
                {modalType === 'edit-business' && 'Edit Business'}
              </h3>
              
              {modalType === 'service' && (
                <div className="space-y-3">
                  {currentUser.role === 'admin' && (
                    <select value={modalForm.businessId} onChange={(e) => setModalForm(p => ({ ...p, businessId: parseInt(e.target.value) }))}
                      className="w-full p-2 border rounded-lg">
                      <option value="">Select Business</option>
                      {data.businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  )}
                  <input type="text" placeholder="Service name" value={modalForm.name}
                    onChange={(e) => setModalForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="number" placeholder="Duration (minutes)" value={modalForm.duration}
                    onChange={(e) => setModalForm(p => ({ ...p, duration: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="number" placeholder="Price" value={modalForm.price}
                    onChange={(e) => setModalForm(p => ({ ...p, price: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                </div>
              )}

              {modalType === 'agent' && (
                <div className="space-y-3">
                  {currentUser.role === 'admin' && (
                    <select value={modalForm.businessId} onChange={(e) => setModalForm(p => ({ ...p, businessId: parseInt(e.target.value) }))}
                      className="w-full p-2 border rounded-lg">
                      <option value="">Select Business</option>
                      {data.businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  )}
                  <input type="text" placeholder="Agent name" value={modalForm.name}
                    onChange={(e) => setModalForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="email" placeholder="Email" value={modalForm.email}
                    onChange={(e) => setModalForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="password" placeholder="Password" value={modalForm.password || ''}
                    onChange={(e) => setModalForm(p => ({ ...p, password: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <div>
                    <label className="block text-sm font-medium mb-2">Working Days</label>
                    <div className="grid grid-cols-2 gap-2">
                      {weekDays.map(day => (
                        <label key={day} className="flex items-center gap-2 p-2 border rounded cursor-pointer hover:bg-stone-50">
                          <input type="checkbox" 
                            checked={selectedDays.includes(day)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedDays(prev => [...prev, day]);
                              } else {
                                setSelectedDays(prev => prev.filter(d => d !== day));
                              }
                            }}
                          />
                          <span className="text-sm">{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {(modalType === 'business' || modalType === 'edit-business') && (
                <div className="space-y-3">
                  <input type="text" placeholder="Business name" value={modalForm.name}
                    onChange={(e) => setModalForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="text" placeholder="Address" value={modalForm.address}
                    onChange={(e) => setModalForm(p => ({ ...p, address: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                  <input type="tel" placeholder="Phone" value={modalForm.phone}
                    onChange={(e) => setModalForm(p => ({ ...p, phone: e.target.value }))}
                    className="w-full p-2 border rounded-lg" />
                </div>
              )}

              <div className="flex gap-2 mt-4">
                <button onClick={() => {
                  if (modalType === 'service') {
                    if (modalForm.businessId && modalForm.name && modalForm.duration && modalForm.price) {
                      setData(p => ({
                        ...p,
                        services: [...p.services, {
                          id: p.services.length + 1,
                          businessId: modalForm.businessId,
                          name: modalForm.name,
                          duration: parseInt(modalForm.duration),
                          price: parseFloat(modalForm.price)
                        }]
                      }));
                      setShowModal(false);
                    } else {
                      alert('Please fill all fields');
                    }
                  } else if (modalType === 'agent') {
                    if (modalForm.businessId && modalForm.name && modalForm.email && modalForm.password) {
                      const newAgent = {
                        id: data.agents.length + 1,
                        businessId: modalForm.businessId,
                        name: modalForm.name,
                        email: modalForm.email,
                        workingDays: selectedDays
                      };
                      const newUser = {
                        id: data.users.length + 1,
                        email: modalForm.email,
                        password: modalForm.password,
                        role: 'agent',
                        name: modalForm.name,
                        agentId: newAgent.id,
                        businessId: modalForm.businessId
                      };
                      setData(p => ({
                        ...p,
                        agents: [...p.agents, newAgent],
                        users: [...p.users, newUser]
                      }));
                      setSelectedDays([]);
                      setShowModal(false);
                    } else {
                      alert('Please fill all fields including password');
                    }
                  } else if (modalType === 'business') {
                    if (modalForm.name && modalForm.address && modalForm.phone) {
                      setData(p => ({
                        ...p,
                        businesses: [...p.businesses, {
                          id: p.businesses.length + 1,
                          name: modalForm.name,
                          address: modalForm.address,
                          phone: modalForm.phone
                        }]
                      }));
                      setShowModal(false);
                    } else {
                      alert('Please fill all fields');
                    }
                  } else if (modalType === 'edit-business') {
                    if (modalForm.name && modalForm.address && modalForm.phone) {
                      setData(p => ({
                        ...p,
                        businesses: p.businesses.map(b => 
                          b.id === modalForm.id ? { ...b, name: modalForm.name, address: modalForm.address, phone: modalForm.phone } : b
                        )
                      }));
                      setShowModal(false);
                    } else {
                      alert('Please fill all fields');
                    }
                  }
                }} className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition">Save</button>
                <button onClick={() => {
                  setShowModal(false);
                  setSelectedDays([]);
                }} className="flex-1 bg-stone-300 py-2 rounded-lg hover:bg-stone-400 transition">Cancel</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookingApp;