// config/database.js - Database configuration
const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.DB_CONNECTION || 'mongodb://localhost:27017/fuel-station', {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error('Database connection failed:', error);
        process.exit(1);
    }
};

module.exports = connectDB;

// models/Employee.js - Employee data model
const mongoose = require('mongoose');

const EmployeeSchema = new mongoose.Schema({
    employeeId: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    position: {
        type: String,
        required: true,
        enum: ['Pump Operator', 'Cashier', 'Supervisor', 'Manager', 'Security', 'Cleaner']
    },
    shift: {
        type: String,
        required: true,
        enum: ['Morning', 'Evening', 'Night']
    },
    customersServed: {
        type: Number,
        default: 0,
        min: 0
    },
    phoneNumber: {
        type: String,
        required: true,
        validate: {
            validator: function(v) {
                return /\d{10}/.test(v);
            },
            message: 'Phone number must be 10 digits'
        }
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        validate: {
            validator: function(v) {
                return /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(v);
            },
            message: 'Invalid email format'
        }
    },
    salary: {
        type: Number,
        required: true,
        min: 0
    },
    joinDate: {
        type: Date,
        default: Date.now
    },
    active: {
        type: Boolean,
        default: true
    },
    performance: {
        rating: {
            type: Number,
            min: 1,
            max: 5,
            default: 3
        },
        reviews: [{
            date: Date,
            reviewer: String,
            rating: Number,
            comments: String
        }]
    }
}, {
    timestamps: true
});

// Index for better query performance
EmployeeSchema.index({ employeeId: 1 });
EmployeeSchema.index({ active: 1, customersServed: -1 });

module.exports = mongoose.model('Employee', EmployeeSchema);

// models/Reservoir.js - Reservoir data model
const mongoose = require('mongoose');

const ReservoirSchema = new mongoose.Schema({
    tankId: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    fuelType: {
        type: String,
        required: true,
        enum: ['Petrol', 'Diesel', 'CNG', 'Electric']
    },
    capacity: {
        type: Number,
        required: true,
        min: 1000, // Minimum 1000 liters
        max: 50000 // Maximum 50000 liters
    },
    currentLevel: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: function(v) {
                return v <= this.capacity;
            },
            message: 'Current level cannot exceed capacity'
        }
    },
    minThreshold: {
        type: Number,
        default: function() {
            return this.capacity * 0.1; // 10% of capacity
        }
    },
    maxThreshold: {
        type: Number,
        default: function() {
            return this.capacity * 0.9; // 90% of capacity
        }
    },
    lastRefill: {
        date: {
            type: Date,
            default: Date.now
        },
        quantity: Number,
        supplier: String,
        cost: Number
    },
    maintenanceHistory: [{
        date: Date,
        type: String, // 'Cleaning', 'Inspection', 'Repair'
        description: String,
        technician: String,
        cost: Number
    }],
    status: {
        type: String,
        enum: ['Active', 'Maintenance', 'Out of Order'],
        default: 'Active'
    }
}, {
    timestamps: true
});

// Virtual field for percentage
ReservoirSchema.virtual('fillPercentage').get(function() {
    return Math.round((this.currentLevel / this.capacity) * 100);
});

// Virtual field for status based on level
ReservoirSchema.virtual('levelStatus').get(function() {
    const percentage = this.fillPercentage;
    if (percentage <= 10) return 'Critical';
    if (percentage <= 30) return 'Low';
    if (percentage <= 70) return 'Medium';
    return 'Good';
});

ReservoirSchema.index({ tankId: 1 });
ReservoirSchema.index({ fuelType: 1 });

module.exports = mongoose.model('Reservoir', ReservoirSchema);

// models/Transaction.js - Transaction data model
const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
    transactionId: {
        type: String,
        required: true,
        unique: true
    },
    employeeId: {
        type: String,
        required: true,
        ref: 'Employee'
    },
    customerId: {
        type: String,
        default: 'WALK_IN'
    },
    fuelType: {
        type: String,
        required: true,
        enum: ['Petrol', 'Diesel', 'CNG', 'Electric']
    },
    quantity: {
        type: Number,
        required: true,
        min: 0.1
    },
    pricePerUnit: {
        type: Number,
        required: true,
        min: 0
    },
    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'Card', 'UPI', 'Digital Wallet'],
        default: 'Cash'
    },
    reservoirId: {
        type: String,
        required: true,
        ref: 'Reservoir'
    },
    vehicleNumber: {
        type: String,
        uppercase: true
    },
    customerPhone: {
        type: String,
        validate: {
            validator: function(v) {
                return !v || /\d{10}/.test(v);
            },
            message: 'Phone number must be 10 digits'
        }
    },
    discount: {
        type: Number,
        default: 0,
        min: 0
    },
    taxes: {
        cgst: Number,
        sgst: Number,
        cess: Number
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for better query performance
TransactionSchema.index({ timestamp: -1 });
TransactionSchema.index({ employeeId: 1, timestamp: -1 });
TransactionSchema.index({ fuelType: 1, timestamp: -1 });

module.exports = mongoose.model('Transaction', TransactionSchema);

// models/FuelPrice.js - Fuel price data model
const mongoose = require('mongoose');

const FuelPriceSchema = new mongoose.Schema({
    fuelType: {
        type: String,
        required: true,
        enum: ['Petrol', 'Diesel', 'CNG', 'Electric']
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    effectiveDate: {
        type: Date,
        default: Date.now
    },
    city: {
        type: String,
        default: 'Delhi'
    },
    state: {
        type: String,
        default: 'Delhi'
    },
    source: {
        type: String,
        enum: ['Manual', 'API', 'Government'],
        default: 'Manual'
    },
    updatedBy: {
        type: String,
        default: 'System'
    }
}, {
    timestamps: true
});

FuelPriceSchema.index({ fuelType: 1, effectiveDate: -1 });

module.exports = mongoose.model('FuelPrice', FuelPriceSchema);

// models/DailyReport.js - Daily statistics model
const mongoose = require('mongoose');

const DailyReportSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        unique: true
    },
    totalCustomers: {
        type: Number,
        default: 0
    },
    totalRevenue: {
        type: Number,
        default: 0
    },
    fuelSold: {
        petrol: { type: Number, default: 0 },
        diesel: { type: Number, default: 0 },
        cng: { type: Number, default: 0 },
        electric: { type: Number, default: 0 }
    },
    employeePerformance: [{
        employeeId: String,
        customersServed: Number,
        revenue: Number
    }],
    expenses: {
        fuelPurchase: { type: Number, default: 0 },
        maintenance: { type: Number, default: 0 },
        salaries: { type: Number, default: 0 },
        utilities: { type: Number, default: 0 },
        other: { type: Number, default: 0 }
    },
    profit: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

DailyReportSchema.index({ date: -1 });

module.exports = mongoose.model('DailyReport', DailyReportSchema);

// controllers/employeeController.js - Employee management logic
const Employee = require('../models/Employee');
const Transaction = require('../models/Transaction');

const employeeController = {
    // Get all active employees
    getAllEmployees: async (req, res) => {
        try {
            const employees = await Employee.find({ active: true });
            res.json(employees);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Create new employee
    createEmployee: async (req, res) => {
        try {
            const { name, position, shift, phoneNumber, email, salary } = req.body;
            
            // Generate employee ID
            const lastEmployee = await Employee.findOne().sort({ employeeId: -1 });
            const newId = lastEmployee ? 
                String(parseInt(lastEmployee.employeeId) + 1).padStart(3, '0') : 
                '001';
            
            const employee = new Employee({
                employeeId: newId,
                name,
                position,
                shift,
                phoneNumber,
                email,
                salary
            });
            
            const savedEmployee = await employee.save();
            res.status(201).json(savedEmployee);
        } catch (error) {
            if (error.code === 11000) {
                res.status(400).json({ error: 'Email already exists' });
            } else {
                res.status(400).json({ error: error.message });
            }
        }
    },

    // Update employee
    updateEmployee: async (req, res) => {
        try {
            const { id } = req.params;
            const updateData = req.body;
            
            const employee = await Employee.findOneAndUpdate(
                { employeeId: id },
                updateData,
                { new: true, runValidators: true }
            );
            
            if (!employee) {
                return res.status(404).json({ error: 'Employee not found' });
            }
            
            res.json(employee);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    },

    // Delete employee (soft delete)
    deleteEmployee: async (req, res) => {
        try {
            const { id } = req.params;
            
            const employee = await Employee.findOneAndUpdate(
                { employeeId: id },
                { active: false },
                { new: true }
            );
            
            if (!employee) {
                return res.status(404).json({ error: 'Employee not found' });
            }
            
            res.json({ message: 'Employee deleted successfully' });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Get employee leaderboard
    getLeaderboard: async (req, res) => {
        try {
            const employees = await Employee.find({ active: true })
                .sort({ customersServed: -1 })
                .limit(10);
            
            const leaderboard = employees.map((emp, index) => ({
                ...emp.toObject(),
                rank: index + 1,
                medal: index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : ''
            }));
            
            res.json(leaderboard);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = employeeController;

// controllers/reservoirController.js - Reservoir management logic
const Reservoir = require('../models/Reservoir.js');

const reservoirController = {
    // Get all reservoirs
    getAllReservoirs: async (req, res) => {
        try {
            const reservoirs = await Reservoir.find({ status: { $ne: 'Out of Order' } });
            const reservoirsWithStatus = reservoirs.map(reservoir => ({
                ...reservoir.toObject(),
                fillPercentage: reservoir.fillPercentage,
                levelStatus: reservoir.levelStatus
            }));
            res.json(reservoirsWithStatus);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Create new reservoir
    createReservoir: async (req, res) => {
        try {
            const reservoir = new Reservoir(req.body);
            const savedReservoir = await reservoir.save();
            res.status(201).json(savedReservoir);
        } catch (error) {
            if (error.code === 11000) {
                res.status(400).json({ error: 'Tank ID already exists' });
            } else {
                res.status(400).json({ error: error.message });
            }
        }
    },

    // Update reservoir
    updateReservoir: async (req, res) => {
        try {
            const { id } = req.params;
            const updateData = req.body;
            
            const reservoir = await Reservoir.findOneAndUpdate(
                { tankId: id },
                updateData,
                { new: true, runValidators: true }
            );
            
            if (!reservoir) {
                return res.status(404).json({ error: 'Reservoir not found' });
            }
            
            res.json(reservoir);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    },

    // Refill reservoir
    refillReservoir: async (req, res) => {
        try {
            const { id } = req.params;
            const { quantity, supplier, cost } = req.body;
            
            const reservoir = await Reservoir.findOne({ tankId: id });
            if (!reservoir) {
                return res.status(404).json({ error: 'Reservoir not found' });
            }
            
            const newLevel = Math.min(
                reservoir.currentLevel + (quantity || reservoir.capacity - reservoir.currentLevel),
                reservoir.capacity
            );
            
            reservoir.currentLevel = newLevel;
            reservoir.lastRefill = {
                date: new Date(),
                quantity: newLevel - reservoir.currentLevel,
                supplier: supplier || 'Unknown',
                cost: cost || 0
            };
            
            await reservoir.save();
            
            res.json({
                message: 'Refill completed successfully',
                reservoir,
                amountAdded: newLevel - (reservoir.currentLevel - (quantity || reservoir.capacity - reservoir.currentLevel))
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Get low fuel alerts
    getLowFuelAlerts: async (req, res) => {
        try {
            const reservoirs = await Reservoir.find({ status: 'Active' });
            const alerts = [];
            
            reservoirs.forEach(reservoir => {
                const percentage = reservoir.fillPercentage;
                if (percentage <= reservoir.minThreshold || percentage <= 30) {
                    alerts.push({
                        type: 'LOW_FUEL',
                        severity: percentage <= 10 ? 'CRITICAL' : 'WARNING',
                        message: `${reservoir.fuelType} level is ${percentage}% in tank ${reservoir.tankId}`,
                        reservoirId: reservoir.tankId,
                        currentLevel: reservoir.currentLevel,
                        capacity: reservoir.capacity,
                        timestamp: new Date()
                    });
                }
            });
            
            res.json(alerts);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = reservoirController;

// utils/analytics.js - Analytics utility functions
const Transaction = require('../models/Transaction');
const Employee = require('../models/Employee');
const Reservoir = require('../models/Reservoir.js');
const DailyReport = require('../models/DailyReport');

const analytics = {
    // Generate daily report
    generateDailyReport: async (date = new Date()) => {
        try {
            const startOfDay = new Date(date.setHours(0, 0, 0, 0));
            const endOfDay = new Date(date.setHours(23, 59, 59, 999));
            
            // Get transactions for the day
            const transactions = await Transaction.find({
                timestamp: { $gte: startOfDay, $lte: endOfDay }
            });
            
            const totalCustomers = transactions.length;
            const totalRevenue = transactions.reduce((sum, t) => sum + t.totalAmount, 0);
            
            // Calculate fuel sold
            const fuelSold = transactions.reduce((acc, t) => {
                const fuelType = t.fuelType.toLowerCase();
                acc[fuelType] = (acc[fuelType] || 0) + t.quantity;
                return acc;
            }, {});
            
            // Calculate employee performance
            const employeePerformance = {};
            transactions.forEach(t => {
                if (!employeePerformance[t.employeeId]) {
                    employeePerformance[t.employeeId] = {
                        customersServed: 0,
                        revenue: 0
                    };
                }
                employeePerformance[t.employeeId].customersServed++;
                employeePerformance[t.employeeId].revenue += t.totalAmount;
            });
            
            const report = {
                date: startOfDay,
                totalCustomers,
                totalRevenue,
                fuelSold,
                employeePerformance: Object.entries(employeePerformance).map(([id, data]) => ({
                    employeeId: id,
                    ...data
                }))
            };
            
            // Save or update report
            await DailyReport.findOneAndUpdate(
                { date: startOfDay },
                report,
                { upsert: true, new: true }
            );
            
            return report;
        } catch (error) {
            throw new Error(`Error generating daily report: ${error.message}`);
        }
    },

    // Get weekly analytics
    getWeeklyAnalytics: async () => {
        try {
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - 7);
            
            const reports = await DailyReport.find({
                date: { $gte: startDate, $lte: endDate }
            }).sort({ date: -1 });
            
            const totalCustomers = reports.reduce((sum, r) => sum + r.totalCustomers, 0);
            const totalRevenue = reports.reduce((sum, r) => sum + r.totalRevenue, 0);
            
            return {
                totalCustomers,
                totalRevenue,
                averageDailyCustomers: Math.round(totalCustomers / 7),
                averageDailyRevenue: Math.round(totalRevenue / 7),
                dailyBreakdown: reports.map(r => ({
                    date: r.date,
                    customers: r.totalCustomers,
                    revenue: r.totalRevenue
                }))
            };
        } catch (error) {
            throw new Error(`Error getting weekly analytics: ${error.message}`);
        }
    },

    // Predict fuel consumption
    predictFuelConsumption: async (fuelType, days = 7) => {
        try {
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);
            
            const transactions = await Transaction.find({
                fuelType,
                timestamp: { $gte: startDate, $lte: endDate }
            });
            
            const totalConsumption = transactions.reduce((sum, t) => sum + t.quantity, 0);
            const dailyAverage = totalConsumption / days;
            
            // Simple prediction based on historical average
            const predictions = [];
            for (let i = 1; i <= 7; i++) {
                const predictedDate = new Date();
                predictedDate.setDate(predictedDate.getDate() + i);
                predictions.push({
                    date: predictedDate,
                    predictedConsumption: Math.round(dailyAverage * 10) / 10
                });
            }
            
            return {
                historicalAverage: dailyAverage,
                predictions,
                confidence: transactions.length > 10 ? 'High' : 'Medium'
            };
        } catch (error) {
            throw new Error(`Error predicting fuel consumption: ${error.message}`);
        }
    }
};

module.exports = analytics;