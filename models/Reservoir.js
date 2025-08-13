// models/Reservoir.js - Reservoir data model
const mongoose = require('mongoose');

const ReservoirSchema = new mongoose.Schema({
    tankId: {
        type: String,
        required: [true, 'Tank ID is required'],
        unique: true,
        uppercase: true,
        trim: true,
        match: [/^[A-Z]\d{3}$/, 'Tank ID must be in format T001, T002, etc.']
    },
    fuelType: {
        type: String,
        required: [true, 'Fuel type is required'],
        enum: {
            values: ['Petrol', 'Diesel', 'CNG', 'Electric'],
            message: '{VALUE} is not a supported fuel type'
        }
    },
    capacity: {
        type: Number,
        required: [true, 'Capacity is required'],
        min: [1000, 'Minimum capacity is 1000 liters'],
        max: [50000, 'Maximum capacity is 50000 liters']
    },
    currentLevel: {
        type: Number,
        required: [true, 'Current level is required'],
        min: [0, 'Current level cannot be negative'],
        validate: {
            validator: function(v) {
                return v <= this.capacity;
            },
            message: 'Current level cannot exceed tank capacity'
        }
    },
    minThreshold: {
        type: Number,
        default: function() {
            return Math.floor(this.capacity * 0.1); // 10% of capacity
        },
        min: [0, 'Minimum threshold cannot be negative']
    },
    maxThreshold: {
        type: Number,
        default: function() {
            return Math.floor(this.capacity * 0.9); // 90% of capacity
        },
        validate: {
            validator: function(v) {
                return v <= this.capacity;
            },
            message: 'Maximum threshold cannot exceed capacity'
        }
    },
    location: {
        section: {
            type: String,
            enum: ['A', 'B', 'C', 'D'],
            default: 'A'
        },
        coordinates: {
            x: Number,
            y: Number
        },
        description: String
    },
    lastRefill: {
        date: {
            type: Date,
            default: Date.now
        },
        quantity: {
            type: Number,
            min: [0, 'Refill quantity cannot be negative']
        },
        supplier: {
            type: String,
            trim: true
        },
        supplierContact: {
            type: String,
            validate: {
                validator: function(v) {
                    return !v || /^[6-9]\d{9}$/.test(v);
                },
                message: 'Supplier contact must be a valid 10-digit number'
            }
        },
        cost: {
            type: Number,
            min: [0, 'Cost cannot be negative']
        },
        pricePerLiter: {
            type: Number,
            min: [0, 'Price per liter cannot be negative']
        },
        invoiceNumber: String,
        quality: {
            density: Number,
            octaneRating: Number, // For petrol
            cetaneNumber: Number, // For diesel
            testDate: Date,
            testResult: {
                type: String,
                enum: ['Pass', 'Fail', 'Pending'],
                default: 'Pending'
            }
        }
    },
    maintenanceHistory: [{
        date: {
            type: Date,
            default: Date.now
        },
        type: {
            type: String,
            enum: ['Cleaning', 'Inspection', 'Repair', 'Calibration', 'Safety Check'],
            required: true
        },
        description: {
            type: String,
            required: true,
            maxlength: 500
        },
        technician: {
            name: String,
            contact: String,
            company: String
        },
        cost: {
            type: Number,
            min: [0, 'Maintenance cost cannot be negative'],
            default: 0
        },
        nextMaintenanceDate: Date,
        status: {
            type: String,
            enum: ['Completed', 'In Progress', 'Scheduled'],
            default: 'Completed'
        },
        images: [String], // URLs to maintenance images
        documents: [String] // URLs to certificates/reports
    }],
    status: {
        type: String,
        enum: ['Active', 'Maintenance', 'Out of Order', 'Decommissioned'],
        default: 'Active'
    },
    specifications: {
        material: {
            type: String,
            enum: ['Steel', 'Fiberglass', 'Concrete', 'Aluminum'],
            default: 'Steel'
        },
        installationDate: Date,
        manufacturer: String,
        model: String,
        warrantyExpiry: Date,
        certifications: [{
            name: String,
            issuedBy: String,
            validUntil: Date,
            documentUrl: String
        }]
    },
    sensors: {
        levelSensor: {
            installed: { type: Boolean, default: false },
            type: String,
            lastCalibration: Date,
            accuracy: Number
        },
        temperatureSensor: {
            installed: { type: Boolean, default: false },
            currentTemp: Number,
            minTemp: Number,
            maxTemp: Number
        },
        pressureSensor: {
            installed: { type: Boolean, default: false },
            currentPressure: Number,
            maxPressure: Number
        }
    },
    consumptionHistory: [{
        date: Date,
        quantitySold: Number,
        remainingLevel: Number,
        averageDaily: Number
    }],
    alerts: [{
        type: {
            type: String,
            enum: ['Low Level', 'High Level', 'Maintenance Due', 'Quality Issue', 'System Error']
        },
        message: String,
        severity: {
            type: String,
            enum: ['Low', 'Medium', 'High', 'Critical'],
            default: 'Medium'
        },
        timestamp: {
            type: Date,
            default: Date.now
        },
        acknowledged: {
            type: Boolean,
            default: false
        },
        acknowledgedBy: String,
        acknowledgedAt: Date
    }]
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual fields
ReservoirSchema.virtual('fillPercentage').get(function() {
    return Math.round((this.currentLevel / this.capacity) * 100);
});

ReservoirSchema.virtual('remainingCapacity').get(function() {
    return this.capacity - this.currentLevel;
});

ReservoirSchema.virtual('levelStatus').get(function() {
    const percentage = this.fillPercentage;
    if (percentage <= 10) return 'Critical';
    if (percentage <= 30) return 'Low';
    if (percentage <= 70) return 'Medium';
    return 'Good';
});

ReservoirSchema.virtual('daysUntilEmpty').get(function() {
    if (!this.consumptionHistory || this.consumptionHistory.length === 0) return null;
    
    // Calculate average daily consumption from last 7 days
    const recentHistory = this.consumptionHistory.slice(-7);
    const avgDaily = recentHistory.reduce((sum, day) => sum + (day.quantitySold || 0), 0) / recentHistory.length;
    
    return avgDaily > 0 ? Math.floor(this.currentLevel / avgDaily) : null;
});

ReservoirSchema.virtual('needsRefill').get(function() {
    return this.currentLevel <= this.minThreshold;
});

ReservoirSchema.virtual('canAcceptDelivery').get(function() {
    return this.remainingCapacity >= (this.capacity * 0.3); // At least 30% space available
});

// Indexes for better query performance
ReservoirSchema.index({ tankId: 1 });
ReservoirSchema.index({ fuelType: 1 });
ReservoirSchema.index({ status: 1 });
ReservoirSchema.index({ currentLevel: 1 });
ReservoirSchema.index({ 'alerts.acknowledged': 1, 'alerts.severity': 1 });

// Pre-save middleware
ReservoirSchema.pre('save', function(next) {
    // Update thresholds if capacity changed
    if (this.isModified('capacity')) {
        if (!this.minThreshold || this.minThreshold === 0) {
            this.minThreshold = Math.floor(this.capacity * 0.1);
        }
        if (!this.maxThreshold || this.maxThreshold === 0) {
            this.maxThreshold = Math.floor(this.capacity * 0.9);
        }
    }

    // Auto-generate alerts based on level
    if (this.isModified('currentLevel')) {
        const percentage = (this.currentLevel / this.capacity) * 100;
        
        // Remove old level alerts
        this.alerts = this.alerts.filter(alert => 
            !['Low Level', 'High Level'].includes(alert.type) || alert.acknowledged
        );

        // Add new alerts if needed
        if (percentage <= 10) {
            this.alerts.push({
                type: 'Low Level',
                message: `Critical: ${this.fuelType} level is ${percentage.toFixed(1)}% in tank ${this.tankId}`,
                severity: 'Critical',
                timestamp: new Date()
            });
        } else if (percentage <= 30) {
            this.alerts.push({
                type: 'Low Level',
                message: `Warning: ${this.fuelType} level is ${percentage.toFixed(1)}% in tank ${this.tankId}`,
                severity: 'High',
                timestamp: new Date()
            });
        }

        if (percentage >= 95) {
            this.alerts.push({
                type: 'High Level',
                message: `Tank ${this.tankId} is ${percentage.toFixed(1)}% full`,
                severity: 'Medium',
                timestamp: new Date()
            });
        }
    }

    next();
});

// Instance methods
ReservoirSchema.methods.refill = function(quantity, refillData = {}) {
    const maxPossibleRefill = this.capacity - this.currentLevel;
    const actualRefill = Math.min(quantity, maxPossibleRefill);
    
    this.currentLevel += actualRefill;
    this.lastRefill = {
        date: new Date(),
        quantity: actualRefill,
        supplier: refillData.supplier || 'Unknown',
        supplierContact: refillData.supplierContact,
        cost: refillData.cost || 0,
        pricePerLiter: refillData.pricePerLiter || 0,
        invoiceNumber: refillData.invoiceNumber,
        quality: refillData.quality || {}
    };

    return this.save();
};

ReservoirSchema.methods.consume = function(quantity) {
    if (quantity > this.currentLevel) {
        throw new Error('Insufficient fuel in reservoir');
    }
    
    this.currentLevel -= quantity;
    
    // Add to consumption history
    const today = new Date().toDateString();
    const existingEntry = this.consumptionHistory.find(entry => 
        entry.date.toDateString() === today
    );
    
    if (existingEntry) {
        existingEntry.quantitySold += quantity;
        existingEntry.remainingLevel = this.currentLevel;
    } else {
        this.consumptionHistory.push({
            date: new Date(),
            quantitySold: quantity,
            remainingLevel: this.currentLevel,
            averageDaily: this.calculateAverageDaily()
        });
    }

    // Keep only last 30 days of history
    this.consumptionHistory = this.consumptionHistory.slice(-30);
    
    return this.save();
};

ReservoirSchema.methods.addMaintenance = function(maintenanceData) {
    this.maintenanceHistory.push({
        ...maintenanceData,
        date: new Date()
    });
    
    // Sort by date (newest first)
    this.maintenanceHistory.sort((a, b) => b.date - a.date);
    
    return this.save();
};

ReservoirSchema.methods.acknowledgeAlert = function(alertId, acknowledgedBy) {
    const alert = this.alerts.id(alertId);
    if (alert) {
        alert.acknowledged = true;
        alert.acknowledgedBy = acknowledgedBy;
        alert.acknowledgedAt = new Date();
    }
    return this.save();
};

ReservoirSchema.methods.calculateAverageDaily = function() {
    if (this.consumptionHistory.length === 0) return 0;
    
    const last7Days = this.consumptionHistory.slice(-7);
    const totalConsumed = last7Days.reduce((sum, day) => sum + day.quantitySold, 0);
    return totalConsumed / last7Days.length;
};

// Static methods
ReservoirSchema.statics.getLowLevelTanks = function() {
    return this.find({
        status: 'Active',
        $expr: { $lte: ['$currentLevel', '$minThreshold'] }
    });
};

ReservoirSchema.statics.getByFuelType = function(fuelType) {
    return this.find({ fuelType: fuelType, status: 'Active' });
};

ReservoirSchema.statics.getTotalCapacity = function(fuelType) {
    const match = fuelType ? { fuelType, status: 'Active' } : { status: 'Active' };
    return this.aggregate([
        { $match: match },
        { $group: { 
            _id: null, 
            totalCapacity: { $sum: '$capacity' },
            totalCurrent: { $sum: '$currentLevel' }
        }}
    ]);
};

ReservoirSchema.statics.getMaintenanceDue = function() {
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    return this.find({
        status: 'Active',
        $or: [
            { 'maintenanceHistory.0.date': { $lt: threeMonthsAgo } },
            { 'maintenanceHistory': { $size: 0 } }
        ]
    });
};

// Export the model
module.exports = mongoose.model('Reservoir', ReservoirSchema);