// models/Employee.js - Employee data model
const mongoose = require('mongoose');

const EmployeeSchema = new mongoose.Schema({
    employeeId: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true
    },
    name: {
        type: String,
        required: [true, 'Employee name is required'],
        trim: true,
        minlength: [2, 'Name must be at least 2 characters long'],
        maxlength: [50, 'Name cannot exceed 50 characters']
    },
    position: {
        type: String,
        required: [true, 'Position is required'],
        enum: {
            values: ['Pump Operator', 'Cashier', 'Supervisor', 'Manager', 'Security', 'Cleaner', 'Maintenance'],
            message: '{VALUE} is not a valid position'
        }
    },
    shift: {
        type: String,
        required: [true, 'Shift is required'],
        enum: {
            values: ['Morning', 'Evening', 'Night'],
            message: '{VALUE} is not a valid shift'
        }
    },
    customersServed: {
        type: Number,
        default: 0,
        min: [0, 'Customers served cannot be negative']
    },
    phoneNumber: {
        type: String,
        required: [true, 'Phone number is required'],
        validate: {
            validator: function(v) {
                return /^[6-9]\d{9}$/.test(v);
            },
            message: 'Phone number must be a valid 10-digit Indian mobile number'
        }
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        validate: {
            validator: function(v) {
                return /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(v);
            },
            message: 'Please enter a valid email address'
        }
    },
    salary: {
        type: Number,
        required: [true, 'Salary is required'],
        min: [0, 'Salary cannot be negative']
    },
    address: {
        street: String,
        city: String,
        state: String,
        pincode: {
            type: String,
            validate: {
                validator: function(v) {
                    return !v || /^\d{6}$/.test(v);
                },
                message: 'Pincode must be 6 digits'
            }
        }
    },
    joinDate: {
        type: Date,
        default: Date.now
    },
    dateOfBirth: {
        type: Date,
        validate: {
            validator: function(v) {
                if (!v) return true;
                const age = (new Date() - v) / (365.25 * 24 * 60 * 60 * 1000);
                return age >= 18 && age <= 65;
            },
            message: 'Employee must be between 18 and 65 years old'
        }
    },
    emergencyContact: {
        name: String,
        relationship: String,
        phone: {
            type: String,
            validate: {
                validator: function(v) {
                    return !v || /^[6-9]\d{9}$/.test(v);
                },
                message: 'Emergency contact must be a valid 10-digit number'
            }
        }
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
            date: {
                type: Date,
                default: Date.now
            },
            reviewer: {
                type: String,
                required: true
            },
            rating: {
                type: Number,
                min: 1,
                max: 5,
                required: true
            },
            comments: {
                type: String,
                maxlength: 500
            },
            categories: {
                punctuality: { type: Number, min: 1, max: 5 },
                customerService: { type: Number, min: 1, max: 5 },
                teamwork: { type: Number, min: 1, max: 5 },
                reliability: { type: Number, min: 1, max: 5 }
            }
        }],
        achievements: [{
            title: String,
            description: String,
            date: Date,
            reward: String
        }]
    },
    attendance: {
        totalDaysWorked: { type: Number, default: 0 },
        totalAbsences: { type: Number, default: 0 },
        lateArrivals: { type: Number, default: 0 },
        overtimeHours: { type: Number, default: 0 }
    },
    training: [{
        courseName: String,
        completionDate: Date,
        certificate: String,
        validUntil: Date
    }],
    bankDetails: {
        accountNumber: String,
        ifscCode: String,
        bankName: String,
        accountHolderName: String
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual fields
EmployeeSchema.virtual('age').get(function() {
    if (!this.dateOfBirth) return null;
    return Math.floor((new Date() - this.dateOfBirth) / (365.25 * 24 * 60 * 60 * 1000));
});

EmployeeSchema.virtual('fullName').get(function() {
    return this.name;
});

EmployeeSchema.virtual('experienceYears').get(function() {
    return Math.floor((new Date() - this.joinDate) / (365.25 * 24 * 60 * 60 * 1000));
});

EmployeeSchema.virtual('averageRating').get(function() {
    if (!this.performance.reviews || this.performance.reviews.length === 0) {
        return this.performance.rating;
    }
    const sum = this.performance.reviews.reduce((total, review) => total + review.rating, 0);
    return (sum / this.performance.reviews.length).toFixed(1);
});

EmployeeSchema.virtual('attendanceRate').get(function() {
    const totalDays = this.attendance.totalDaysWorked + this.attendance.totalAbsences;
    if (totalDays === 0) return 100;
    return ((this.attendance.totalDaysWorked / totalDays) * 100).toFixed(1);
});

// Indexes for better query performance
EmployeeSchema.index({ employeeId: 1 });
EmployeeSchema.index({ email: 1 });
EmployeeSchema.index({ active: 1, customersServed: -1 });
EmployeeSchema.index({ position: 1, shift: 1 });
EmployeeSchema.index({ 'performance.rating': -1 });

// Pre-save middleware
EmployeeSchema.pre('save', function(next) {
    // Auto-generate employee ID if not provided
    if (!this.employeeId && this.isNew) {
        this.constructor.countDocuments({}, (err, count) => {
            if (err) return next(err);
            this.employeeId = 'EMP' + String(count + 1).padStart(3, '0');
            next();
        });
    } else {
        next();
    }
});

// Instance methods
EmployeeSchema.methods.addReview = function(reviewData) {
    this.performance.reviews.push(reviewData);
    
    // Update overall rating based on recent reviews
    const recentReviews = this.performance.reviews.slice(-5); // Last 5 reviews
    const avgRating = recentReviews.reduce((sum, review) => sum + review.rating, 0) / recentReviews.length;
    this.performance.rating = Math.round(avgRating);
    
    return this.save();
};

EmployeeSchema.methods.updateCustomerCount = function(increment = 1) {
    this.customersServed += increment;
    return this.save();
};

EmployeeSchema.methods.markAttendance = function(status = 'present', isLate = false, overtimeHours = 0) {
    if (status === 'present') {
        this.attendance.totalDaysWorked += 1;
        if (isLate) this.attendance.lateArrivals += 1;
        if (overtimeHours > 0) this.attendance.overtimeHours += overtimeHours;
    } else {
        this.attendance.totalAbsences += 1;
    }
    return this.save();
};

// Static methods
EmployeeSchema.statics.getTopPerformers = function(limit = 5) {
    return this.find({ active: true })
        .sort({ customersServed: -1, 'performance.rating': -1 })
        .limit(limit);
};

EmployeeSchema.statics.getByShift = function(shift) {
    return this.find({ active: true, shift: shift });
};

EmployeeSchema.statics.getLeaderboard = function() {
    return this.find({ active: true })
        .sort({ customersServed: -1 })
        .select('employeeId name position shift customersServed performance.rating');
};

// Export the model
module.exports = mongoose.model('Employee', EmployeeSchema);