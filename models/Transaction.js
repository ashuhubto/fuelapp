// models/Transaction.js - Transaction data model
const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
    transactionId: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    employeeId: {
        type: String,
        required: [true, 'Employee ID is required'],
        ref: 'Employee'
    },
    customerId: {
        type: String,
        default: 'WALK_IN',
        trim: true
    },
    customerDetails: {
        name: {
            type: String,
            trim: true
        },
        phone: {
            type: String,
            validate: {
                validator: function(v) {
                    return !v || /^[6-9]\d{9}$/.test(v);
                },
                message: 'Phone number must be a valid 10-digit Indian mobile number'
            }
        },
        email: {
            type: String,
            lowercase: true,
            validate: {
                validator: function(v) {
                    return !v || /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(v);
                },
                message: 'Invalid email format'
            }
        },
        loyaltyCardNumber: String,
        address: {
            city: String,
            state: String
        }
    },
    vehicleDetails: {
        vehicleNumber: {
            type: String,
            uppercase: true,
            trim: true,
            validate: {
                validator: function(v) {
                    return !v || /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,2}[0-9]{4}$/.test(v);
                },
                message: 'Invalid vehicle number format'
            }
        },
        vehicleType: {
            type: String,
            enum: ['Car', 'Motorcycle', 'Truck', 'Bus', 'Auto Rickshaw', 'Tractor', 'Other'],
            default: 'Car'
        },
        make: String,
        model: String,
        year: {
            type: Number,
            min: [1950, 'Vehicle year cannot be before 1950'],
            max: [new Date().getFullYear() + 1, 'Vehicle year cannot be in the future']
        },
        engineCapacity: Number, // in CC
        fuelCapacity: Number // in liters
    },
    fuelDetails: {
        fuelType: {
            type: String,
            required: [true, 'Fuel type is required'],
            enum: {
                values: ['Petrol', 'Diesel', 'CNG', 'Electric'],
                message: '{VALUE} is not a supported fuel type'
            }
        },
        grade: {
            type: String,
            enum: ['Regular', 'Premium', 'Super Premium'],
            default: 'Regular'
        },
        quantity: {
            type: Number,
            required: [true, 'Quantity is required'],
            min: [0.1, 'Minimum quantity is 0.1 liters']
        },
        pricePerUnit: {
            type: Number,
            required: [true, 'Price per unit is required'],
            min: [0, 'Price cannot be negative']
        },
        pumpNumber: {
            type: String,
            required: true
        },
        reservoirId: {
            type: String,
            required: [true, 'Reservoir ID is required'],
            ref: 'Reservoir'
        }
    },
    billing: {
        subtotal: {
            type: Number,
            required: true,
            min: [0, 'Subtotal cannot be negative']
        },
        taxes: {
            cgst: { type: Number, default: 0 },
            sgst: { type: Number, default: 0 },
            cess: { type: Number, default: 0 },
            vat: { type: Number, default: 0 }
        },
        discount: {
            amount: { type: Number, default: 0, min: 0 },
            type: {
                type: String,
                enum: ['Percentage', 'Fixed Amount', 'Loyalty', 'Promotional'],
                default: 'Fixed Amount'
            },
            reason: String,
            couponCode: String
        },
        totalAmount: {
            type: Number,
            required: [true, 'Total amount is required'],
            min: [0, 'Total amount cannot be negative']
        },
        roundingAdjustment: {
            type: Number,
            default: 0
        }
    },
    payment: {
        method: {
            type: String,
            enum: ['Cash', 'Card', 'UPI', 'Digital Wallet', 'Credit', 'Fuel Card'],
            default: 'Cash'
        },
        status: {
            type: String,
            enum: ['Pending', 'Completed', 'Failed', 'Refunded', 'Cancelled'],
            default: 'Completed'
        },
        transactionReference: String, // For digital payments
        amountReceived: Number,
        changeReturned: { type: Number, default: 0 },
        cardDetails: {
            last4Digits: String,
            cardType: String,
            bankName: String
        },
        upiDetails: {
            vpa: String,
            transactionId: String
        }
    },
    receipts: {
        receiptNumber: {
            type: String,
            unique: true
        },
        printed: { type: Boolean, default: false },
        emailSent: { type: Boolean, default: false },
        smsSent: { type: Boolean, default: false },
        digitalReceiptUrl: String
    },
    location: {
        pumpNumber: String,
        latitude: Number,
        longitude: Number,
        stationId: String
    },
    timing: {
        startTime: {
            type: Date,
            default: Date.now
        },
        endTime: Date,
        duration: Number, // in seconds
        queueTime: Number, // time spent in queue
        serviceTime: Number // actual service time
    },
    quality: {
        fuelTemperature: Number,
        density: Number,
        dispenserReading: {
            start: Number,
            end: Number,
            totalDispensed: Number
        },
        qualityCheck: {
            passed: { type: Boolean, default: true },
            issues: [String],
            inspector: String
        }
    },
    loyalty: {
        pointsEarned: { type: Number, default: 0 },
        pointsRedeemed: { type: Number, default: 0 },
        membershipTier: {
            type: String,
            enum: ['Bronze', 'Silver', 'Gold', 'Platinum'],
            default: 'Bronze'
        },
        benefits: [String]
    },
    feedback: {
        rating: {
            type: Number,
            min: 1,
            max: 5
        },
        comments: {
            type: String,
            maxlength: 500
        },
        categories: {
            serviceQuality: Number,
            speedOfService: Number,
            fuelQuality: Number,
            cleanliness: Number,
            staffBehavior: Number
        },
        followUpRequired: { type: Boolean, default: false }
    },
    promotions: [{
        name: String,
        description: String,
        discountAmount: Number,
        validUntil: Date
    }],
    status: {
        type: String,
        enum: ['Initiated', 'In Progress', 'Completed', 'Cancelled', 'Refunded', 'Disputed'],
        default: 'Completed'
    },
    metadata: {
        shift: {
            type: String,
            enum: ['Morning', 'Evening', 'Night']
        },
        weather: String,
        busyPeriod: Boolean,
        specialEvent: String,
        notes: String
    },
    refund: {
        refunded: { type: Boolean, default: false },
        refundAmount: Number,
        refundReason: String,
        refundDate: Date,
        refundedBy: String,
        refundMethod: String
    },
    audit: {
        createdBy: String,
        modifiedBy: String,
        modifications: [{
            field: String,
            oldValue: mongoose.Schema.Types.Mixed,
            newValue: mongoose.Schema.Types.Mixed,
            modifiedBy: String,
            modifiedAt: Date,
            reason: String
        }],
        flags: [{
            type: String,
            description: String,
            flaggedBy: String,
            flaggedAt: Date,
            resolved: { type: Boolean, default: false }
        }]
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual fields
TransactionSchema.virtual('profit').get(function() {
    // Assuming 10% profit margin on fuel sales
    return this.billing.totalAmount * 0.10;
});

TransactionSchema.virtual('totalTaxes').get(function() {
    const taxes = this.billing.taxes;
    return (taxes.cgst || 0) + (taxes.sgst || 0) + (taxes.cess || 0) + (taxes.vat || 0);
});

TransactionSchema.virtual('effectivePrice').get(function() {
    return this.billing.totalAmount / this.fuelDetails.quantity;
});

TransactionSchema.virtual('customerType').get(function() {
    return this.customerId === 'WALK_IN' ? 'Walk-in' : 'Regular';
});

TransactionSchema.virtual('timeOfDay').get(function() {
    const hour = this.timing.startTime.getHours();
    if (hour >= 6 && hour < 12) return 'Morning';
    if (hour >= 12 && hour < 18) return 'Afternoon';
    if (hour >= 18 && hour < 22) return 'Evening';
    return 'Night';
});

// Indexes for better query performance
TransactionSchema.index({ transactionId: 1 });
TransactionSchema.index({ employeeId: 1, createdAt: -1 });
TransactionSchema.index({ 'customerDetails.phone': 1 });
TransactionSchema.index({ 'vehicleDetails.vehicleNumber': 1 });
TransactionSchema.index({ 'fuelDetails.fuelType': 1, createdAt: -1 });
TransactionSchema.index({ 'payment.method': 1, createdAt: -1 });
TransactionSchema.index({ 'billing.totalAmount': -1 });
TransactionSchema.index({ createdAt: -1 });
TransactionSchema.index({ status: 1 });

// Compound indexes for complex queries
TransactionSchema.index({ employeeId: 1, 'fuelDetails.fuelType': 1, createdAt: -1 });
TransactionSchema.index({ 'timing.startTime': -1, 'billing.totalAmount': -1 });

// Pre-save middleware
TransactionSchema.pre('save', function(next) {
    // Auto-generate transaction ID if not provided
    if (!this.transactionId && this.isNew) {
        const timestamp = Date.now().toString(36).toUpperCase();
        const random = Math.random().toString(36).substr(2, 3).toUpperCase();
        this.transactionId = `TXN${timestamp}${random}`;
    }

    // Auto-generate receipt number
    if (!this.receipts.receiptNumber && this.isNew) {
        const date = new Date();
        const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
        this.receipts.receiptNumber = `RCP${dateStr}${Date.now().toString().slice(-4)}`;
    }

    // Calculate timing duration
    if (this.timing.startTime && this.timing.endTime) {
        this.timing.duration = Math.floor((this.timing.endTime - this.timing.startTime) / 1000);
    }

    // Calculate subtotal and total
    if (this.fuelDetails.quantity && this.fuelDetails.pricePerUnit) {
        this.billing.subtotal = this.fuelDetails.quantity * this.fuelDetails.pricePerUnit;
        
        const totalTaxes = this.totalTaxes;
        const discountAmount = this.billing.discount.amount || 0;
        
        this.billing.totalAmount = this.billing.subtotal + totalTaxes - discountAmount + (this.billing.roundingAdjustment || 0);
    }

    // Set shift based on time
    if (!this.metadata.shift) {
        const hour = this.timing.startTime.getHours();
        if (hour >= 6 && hour < 14) this.metadata.shift = 'Morning';
        else if (hour >= 14 && hour < 22) this.metadata.shift = 'Evening';
        else this.metadata.shift = 'Night';
    }

    next();
});

// Post-save middleware
TransactionSchema.post('save', async function(doc) {
    // Update employee customer count
    try {
        const Employee = mongoose.model('Employee');
        await Employee.findOneAndUpdate(
            { employeeId: doc.employeeId },
            { $inc: { customersServed: 1 } }
        );
    } catch (error) {
        console.error('Error updating employee customer count:', error);
    }

    // Update reservoir level
    try {
        const Reservoir = mongoose.model('Reservoir');
        await Reservoir.findOneAndUpdate(
            { tankId: doc.fuelDetails.reservoirId },
            { $inc: { currentLevel: -doc.fuelDetails.quantity } }
        );
    } catch (error) {
        console.error('Error updating reservoir level:', error);
    }
});

// Instance methods
TransactionSchema.methods.processRefund = function(refundData) {
    if (this.refund.refunded) {
        throw new Error('Transaction already refunded');
    }

    this.refund = {
        refunded: true,
        refundAmount: refundData.amount || this.billing.totalAmount,
        refundReason: refundData.reason,
        refundDate: new Date(),
        refundedBy: refundData.refundedBy,
        refundMethod: refundData.method || this.payment.method
    };

    this.status = 'Refunded';
    return this.save();
};

TransactionSchema.methods.addFeedback = function(feedbackData) {
    this.feedback = {
        ...this.feedback.toObject(),
        ...feedbackData,
        followUpRequired: feedbackData.rating <= 2 || feedbackData.followUpRequired
    };
    return this.save();
};

TransactionSchema.methods.flagTransaction = function(flagData) {
    this.audit.flags.push({
        type: flagData.type,
        description: flagData.description,
        flaggedBy: flagData.flaggedBy,
        flaggedAt: new Date()
    });
    return this.save();
};

TransactionSchema.methods.addModification = function(field, oldValue, newValue, modifiedBy, reason) {
    this.audit.modifications.push({
        field,
        oldValue,
        newValue,
        modifiedBy,
        modifiedAt: new Date(),
        reason
    });
    this.audit.modifiedBy = modifiedBy;
    return this.save();
};

TransactionSchema.methods.calculateLoyaltyPoints = function() {
    // 1 point per ₹10 spent
    const basePoints = Math.floor(this.billing.totalAmount / 10);
    
    // Bonus points for different fuel types
    const fuelMultiplier = {
        'Petrol': 1,
        'Diesel': 1.2,
        'CNG': 1.5,
        'Electric': 2
    };
    
    const multiplier = fuelMultiplier[this.fuelDetails.fuelType] || 1;
    this.loyalty.pointsEarned = Math.floor(basePoints * multiplier);
    
    return this.loyalty.pointsEarned;
};

// Static methods
TransactionSchema.statics.getDailyReport = function(date) {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return this.aggregate([
        {
            $match: {
                createdAt: { $gte: startOfDay, $lte: endOfDay },
                status: 'Completed'
            }
        },
        {
            $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                totalRevenue: { $sum: '$billing.totalAmount' },
                totalQuantity: { $sum: '$fuelDetails.quantity' },
                avgTransactionAmount: { $avg: '$billing.totalAmount' },
                fuelBreakdown: {
                    $push: {
                        fuelType: '$fuelDetails.fuelType',
                        quantity: '$fuelDetails.quantity',
                        amount: '$billing.totalAmount'
                    }
                }
            }
        }
    ]);
};

TransactionSchema.statics.getEmployeePerformance = function(employeeId, startDate, endDate) {
    return this.aggregate([
        {
            $match: {
                employeeId: employeeId,
                createdAt: { $gte: startDate, $lte: endDate },
                status: 'Completed'
            }
        },
        {
            $group: {
                _id: '$employeeId',
                totalTransactions: { $sum: 1 },
                totalRevenue: { $sum: '$billing.totalAmount' },
                avgTransactionAmount: { $avg: '$billing.totalAmount' },
                totalQuantityDispensed: { $sum: '$fuelDetails.quantity' }
            }
        }
    ]);
};

TransactionSchema.statics.getFuelTypeAnalysis = function(startDate, endDate) {
    return this.aggregate([
        {
            $match: {
                createdAt: { $gte: startDate, $lte: endDate },
                status: 'Completed'
            }
        },
        {
            $group: {
                _id: '$fuelDetails.fuelType',
                totalTransactions: { $sum: 1 },
                totalRevenue: { $sum: '$billing.totalAmount' },
                totalQuantity: { $sum: '$fuelDetails.quantity' },
                avgPricePerLiter: { $avg: '$fuelDetails.pricePerUnit' }
            }
        },
        {
            $sort: { totalRevenue: -1 }
        }
    ]);
};

TransactionSchema.statics.getHourlyAnalysis = function(date) {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return this.aggregate([
        {
            $match: {
                createdAt: { $gte: startOfDay, $lte: endOfDay },
                status: 'Completed'
            }
        },
        {
            $group: {
                _id: { $hour: '$createdAt' },
                transactions: { $sum: 1 },
                revenue: { $sum: '$billing.totalAmount' }
            }
        },
        {
            $sort: { _id: 1 }
        }
    ]);
};

TransactionSchema.statics.getTopCustomers = function(limit = 10) {
    return this.aggregate([
        {
            $match: {
                customerId: { $ne: 'WALK_IN' },
                status: 'Completed'
            }
        },
        {
            $group: {
                _id: '$customerId',
                totalTransactions: { $sum: 1 },
                totalSpent: { $sum: '$billing.totalAmount' },
                avgTransactionAmount: { $avg: '$billing.totalAmount' },
                lastVisit: { $max: '$createdAt' },
                customerDetails: { $first: '$customerDetails' }
            }
        },
        {
            $sort: { totalSpent: -1 }
        },
        {
            $limit: limit
        }
    ]);
};

// Export the model
module.exports = mongoose.model('Transaction', TransactionSchema);
