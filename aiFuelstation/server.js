// Import packages
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
dotenv.config();

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// server.js - Main server file

const app = express();
app.use(express.static('public'));
app.use(express.json());
app.use(cors());


mongoose.connect('mongodb://localhost:27017/fuelstation', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
});
mongoose.connection.on('connected', () => {
    console.log('Connected to MongoDB');
});
// In-memory data storage
const employeeSchema = new mongoose.Schema({
  id: String,
  name: String,
  position: String,
  shift: String,
  customersServed: Number,
  active: Boolean,
});
const reservoirSchema = new mongoose.Schema({
  id: String,
  fuelType: String,
  capacity: Number,
  currentLevel: Number,
  status: String,
  lastRefill: Date,
});
const priceSchema = new mongoose.Schema({
  petrol: Number,
  diesel: Number,
  cng: Number,
  electric: Number,
  lastUpdated: Date,
});
const dailyStatsSchema = new mongoose.Schema({
  totalCustomers: Number,
  totalRevenue: Number,
  date: String,
});

const Employee = mongoose.model('Employee', employeeSchema);
const Reservoir = mongoose.model('Reservoir', reservoirSchema);
const Price = mongoose.model('Price', priceSchema);
const DailyStats = mongoose.model('DailyStats', dailyStatsSchema);


let reservoirs = [
    { id: 'T001', fuelType: 'Petrol', capacity: 10000, currentLevel: 7500, status: 'Good', lastRefill: new Date() },
    { id: 'T002', fuelType: 'Diesel', capacity: 8000, currentLevel: 2000, status: 'Low', lastRefill: new Date() },
    { id: 'T003', fuelType: 'CNG', capacity: 5000, currentLevel: 4200, status: 'Good', lastRefill: new Date() }
];

let fuelPrices = {
    petrol: 102.50,
    diesel: 89.75,
    cng: 75.20,
    electric: 8.50,
    lastUpdated: new Date()
};

let dailyStats = {
    totalCustomers: 247,
    totalRevenue: 45230,
    date: new Date().toDateString()
};

// Routes

// Dashboard API
app.get('/api/dashboard', (req, res) => {
    res.json({
        totalEmployees: employees.filter(emp => emp.active).length,
        totalReservoirs: reservoirs.length,
        todayCustomers: dailyStats.totalCustomers,
        todayRevenue: dailyStats.totalRevenue,
        lastUpdated: new Date()
    });
});

// Employee Management APIs
app.get('/api/employees', (req, res) => {
    res.json(employees.filter(emp => emp.active));
});

app.post('/api/employees', (req, res) => {
    const { name, position, shift } = req.body;
    
    if (!name || !position || !shift) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const newEmployee = {
        id: String(employees.length + 1).padStart(3, '0'),
        name,
        position,
        shift,
        customersServed: 0,
        active: true
    };

    employees.push(newEmployee);
    res.status(201).json(newEmployee);
});

app.put('/api/employees/:id', (req, res) => {
    const { id } = req.params;
    const { name, position, shift, customersServed } = req.body;
    
    const employeeIndex = employees.findIndex(emp => emp.id === id);
    if (employeeIndex === -1) {
        return res.status(404).json({ error: 'Employee not found' });
    }

    employees[employeeIndex] = {
        ...employees[employeeIndex],
        name: name || employees[employeeIndex].name,
        position: position || employees[employeeIndex].position,
        shift: shift || employees[employeeIndex].shift,
        customersServed: customersServed !== undefined ? customersServed : employees[employeeIndex].customersServed
    };

    res.json(employees[employeeIndex]);
});

app.delete('/api/employees/:id', (req, res) => {
    const { id } = req.params;
    
    const employeeIndex = employees.findIndex(emp => emp.id === id);
    if (employeeIndex === -1) {
        return res.status(404).json({ error: 'Employee not found' });
    }

    employees[employeeIndex].active = false;
    res.json({ message: 'Employee deleted successfully' });
});

app.get('/api/employees/leaderboard', (req, res) => {
    const activeEmployees = employees
        .filter(emp => emp.active)
        .sort((a, b) => b.customersServed - a.customersServed)
        .map((emp, index) => ({
            ...emp,
            rank: index + 1,
            medal: index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : ''
        }));
    
    res.json(activeEmployees);
});

// Reservoir Management APIs
app.get('/api/reservoirs', (req, res) => {
    const reservoirsWithStatus = reservoirs.map(reservoir => {
        const percentage = (reservoir.currentLevel / reservoir.capacity) * 100;
        let status = 'Good';
        if (percentage < 30) status = 'Low';
        if (percentage < 10) status = 'Critical';
        
        return {
            ...reservoir,
            percentage: Math.round(percentage),
            status
        };
    });
    
    res.json(reservoirsWithStatus);
});

app.post('/api/reservoirs', (req, res) => {
    const { id, fuelType, capacity, currentLevel } = req.body;
    
    if (!id || !fuelType || !capacity || currentLevel === undefined) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const existingReservoir = reservoirs.find(reservoir => reservoir.id === id);
    if (existingReservoir) {
        return res.status(400).json({ error: 'Reservoir ID already exists' });
    }

    const newReservoir = {
        id,
        fuelType,
        capacity: parseInt(capacity),
        currentLevel: parseInt(currentLevel),
        lastRefill: new Date()
    };

    reservoirs.push(newReservoir);
    res.status(201).json(newReservoir);
});

app.put('/api/reservoirs/:id', (req, res) => {
    const { id } = req.params;
    const { fuelType, capacity, currentLevel } = req.body;
    
    const reservoirIndex = reservoirs.findIndex(reservoir => reservoir.id === id);
    if (reservoirIndex === -1) {
        return res.status(404).json({ error: 'Reservoir not found' });
    }

    reservoirs[reservoirIndex] = {
        ...reservoirs[reservoirIndex],
        fuelType: fuelType || reservoirs[reservoirIndex].fuelType,
        capacity: capacity ? parseInt(capacity) : reservoirs[reservoirIndex].capacity,
        currentLevel: currentLevel !== undefined ? parseInt(currentLevel) : reservoirs[reservoirIndex].currentLevel,
        lastRefill: currentLevel ? new Date() : reservoirs[reservoirIndex].lastRefill
    };

    res.json(reservoirs[reservoirIndex]);
});

app.post('/api/reservoirs/:id/refill', (req, res) => {
    const { id } = req.params;
    const { amount } = req.body;
    
    const reservoirIndex = reservoirs.findIndex(reservoir => reservoir.id === id);
    if (reservoirIndex === -1) {
        return res.status(404).json({ error: 'Reservoir not found' });
    }

    const reservoir = reservoirs[reservoirIndex];
    const newLevel = Math.min(reservoir.currentLevel + parseInt(amount || reservoir.capacity), reservoir.capacity);
    
    reservoirs[reservoirIndex] = {
        ...reservoir,
        currentLevel: newLevel,
        lastRefill: new Date()
    };

    res.json({
        message: 'Refill completed successfully',
        reservoir: reservoirs[reservoirIndex],
        amountAdded: newLevel - reservoir.currentLevel
    });
});

// Fuel Prices APIs
app.get('/api/prices', (req, res) => {
    res.json(fuelPrices);
});

app.put('/api/prices', (req, res) => {
    const { petrol, diesel, cng, electric } = req.body;
    
    if (petrol) fuelPrices.petrol = parseFloat(petrol);
    if (diesel) fuelPrices.diesel = parseFloat(diesel);
    if (cng) fuelPrices.cng = parseFloat(cng);
    if (electric) fuelPrices.electric = parseFloat(electric);
    
    fuelPrices.lastUpdated = new Date();
    
    res.json(fuelPrices);
});

app.post('/api/prices/update', (req, res) => {
    // Simulate API call to get real-time prices
    fuelPrices = {
        petrol: +(Math.random() * 5 + 100).toFixed(2),
        diesel: +(Math.random() * 5 + 87).toFixed(2),
        cng: +(Math.random() * 3 + 73).toFixed(2),
        electric: +(Math.random() * 2 + 7).toFixed(2),
        lastUpdated: new Date()
    };
    
    res.json(fuelPrices);
});

// Transaction APIs (for customer service tracking)
app.post('/api/transactions', (req, res) => {
    const { employeeId, customerId, fuelType, quantity, amount } = req.body;
    
    if (!employeeId || !fuelType || !quantity || !amount) {
        return res.status(400).json({ error: 'Required fields missing' });
    }

    // Update employee customer count
    const employeeIndex = employees.findIndex(emp => emp.id === employeeId);
    if (employeeIndex !== -1) {
        employees[employeeIndex].customersServed += 1;
    }

    // Update daily stats
    dailyStats.totalCustomers += 1;
    dailyStats.totalRevenue += parseFloat(amount);

    // Update reservoir level
    const reservoirIndex = reservoirs.findIndex(r => r.fuelType.toLowerCase() === fuelType.toLowerCase());
    if (reservoirIndex !== -1) {
        reservoirs[reservoirIndex].currentLevel = Math.max(0, reservoirs[reservoirIndex].currentLevel - parseFloat(quantity));
    }

    const transaction = {
        id: Date.now().toString(),
        employeeId,
        customerId: customerId || 'WALK_IN',
        fuelType,
        quantity: parseFloat(quantity),
        amount: parseFloat(amount),
        timestamp: new Date()
    };

    res.status(201).json({
        message: 'Transaction recorded successfully',
        transaction
    });
});

// Analytics APIs
app.get('/api/analytics/daily', (req, res) => {
    const today = new Date().toDateString();
    
    res.json({
        date: today,
        totalCustomers: dailyStats.totalCustomers,
        totalRevenue: dailyStats.totalRevenue,
        averageTransaction: dailyStats.totalRevenue / dailyStats.totalCustomers,
        topEmployee: employees
            .filter(emp => emp.active)
            .sort((a, b) => b.customersServed - a.customersServed)[0],
        reservoirStatus: reservoirs.map(r => ({
            id: r.id,
            fuelType: r.fuelType,
            fillLevel: Math.round((r.currentLevel / r.capacity) * 100)
        }))
    });
});

app.get('/api/analytics/weekly', (req, res) => {
    // Simulate weekly data
    const weeklyData = {
        totalCustomers: dailyStats.totalCustomers * 7,
        totalRevenue: dailyStats.totalRevenue * 7,
        dailyBreakdown: []
    };

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        weeklyData.dailyBreakdown.push({
            date: date.toDateString(),
            customers: Math.floor(Math.random() * 100) + 200,
            revenue: Math.floor(Math.random() * 20000) + 35000
        });
    }

    res.json(weeklyData);
});

// Inventory Management
app.get('/api/inventory/alerts', (req, res) => {
    const alerts = [];
    
    reservoirs.forEach(reservoir => {
        const percentage = (reservoir.currentLevel / reservoir.capacity) * 100;
        if (percentage < 30) {
            alerts.push({
                type: 'LOW_FUEL',
                severity: percentage < 10 ? 'CRITICAL' : 'WARNING',
                message: `${reservoir.fuelType} level is ${Math.round(percentage)}% in tank ${reservoir.id}`,
                reservoirId: reservoir.id,
                timestamp: new Date()
            });
        }
    });

    res.json(alerts);
});

// Backup and Restore APIs
app.get('/api/backup', (req, res) => {
    const backupData = {
        employees: employees,
        reservoirs: reservoirs,
        fuelPrices: fuelPrices,
        dailyStats: dailyStats,
        timestamp: new Date()
    };
    
    res.json(backupData);
});

app.post('/api/restore', (req, res) => {
    const { employees: empData, reservoirs: resData, fuelPrices: priceData, dailyStats: statsData } = req.body;
    
    if (empData) employees = empData;
    if (resData) reservoirs = resData;
    if (priceData) fuelPrices = priceData;
    if (statsData) dailyStats = statsData;
    
    res.json({ message: 'Data restored successfully' });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Debug: log all registered routes before starting server
function listRoutes(app) {
  console.log("=== Registered Routes ===");
  app._router.stack.forEach((middleware) => {
    if (middleware.route) {
      // Routes directly attached to app
      console.log(`${Object.keys(middleware.route.methods).join(',').toUpperCase()} ${middleware.route.path}`);
    } else if (middleware.name === 'router' && middleware.handle.stack) {
      // Routes inside a router
      middleware.handle.stack.forEach((handler) => {
        if (handler.route) {
          console.log(`${Object.keys(handler.route.methods).join(',').toUpperCase()} ${handler.route.path}`);
        }
      });
    }
  });
  console.log("=========================");
}

// Call the function to print routes
listRoutes(app);
app.get('/', (req, res) => {
  res.send('🚀 AI Fuel Station API is running');
});

    // Simulate real-time updates
    setInterval(() => {
        // Randomly update customer count and revenue
        dailyStats.totalCustomers += Math.floor(Math.random() * 3);
        dailyStats.totalRevenue += Math.floor(Math.random() * 1000) + 100;
        
        // Randomly decrease fuel levels
        reservoirs.forEach(reservoir => {
            const consumption = Math.floor(Math.random() * 50) + 10;
            reservoir.currentLevel = Math.max(0, reservoir.currentLevel - consumption);
        });
        
        console.log(`📈 Stats updated - Customers: ${dailyStats.totalCustomers}, Revenue: ₹${dailyStats.totalRevenue}`);
    }, 60000); // Update every minute