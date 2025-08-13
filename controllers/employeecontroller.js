// controllers/employeeController.js - Employee Management with Reservoir Integration
const Employee = require('../models/Employee');
const Transaction = require('../models/Transaction');
const Reservoir = require('../models/Reservoir');
const reservoirController = require('./reservoircontroller');
const { sendAlert, logActivity } = require('../utils/notifications');
const { calculatePerformanceMetrics } = require('../utils/analytics');

class EmployeeController {
    constructor() {
        this.reservoirController = null; // Will be set after both controllers are initialized
    }

    // Set reservoir controller reference for cross-communication
    setReservoirController(reservoirCtrl) {
        this.reservoirController = reservoirCtrl;
    }

    // Get all active employees with their assigned reservoirs and performance data
    async getAllEmployees(req, res) {
        try {
            const employees = await Employee.find({ active: true }).lean();
            
            // Enhance employee data with reservoir assignments and performance metrics
            const enhancedEmployees = await Promise.all(
                employees.map(async (employee) => {
                    // Get assigned reservoirs
                    const assignedReservoirs = await Reservoir.find({
                        assignedOperators: employee.employeeId,
                        status: { $ne: 'Out of Order' }
                    }).select('tankId fuelType currentLevel capacity');

                    // Calculate today's performance
                    const todayStart = new Date();
                    todayStart.setHours(0, 0, 0, 0);
                    
                    const todayTransactions = await Transaction.find({
                        employeeId: employee.employeeId,
                        timestamp: { $gte: todayStart }
                    });

                    const todayRevenue = todayTransactions.reduce((sum, t) => sum + t.totalAmount, 0);
                    const todayCustomers = todayTransactions.length;

                    // Get reservoir status for assigned tanks
                    const reservoirStatus = assignedReservoirs.map(reservoir => ({
                        tankId: reservoir.tankId,
                        fuelType: reservoir.fuelType,
                        fillPercentage: Math.round((reservoir.currentLevel / reservoir.capacity) * 100),
                        status: this._getReservoirStatus(reservoir.currentLevel, reservoir.capacity)
                    }));

                    return {
                        ...employee,
                        assignedReservoirs: reservoirStatus,
                        todayPerformance: {
                            customersServed: todayCustomers,
                            revenue: todayRevenue,
                            averageTransactionValue: todayCustomers > 0 ? (todayRevenue / todayCustomers) : 0
                        },
                        alerts: this._generateEmployeeAlerts(employee, reservoirStatus)
                    };
                })
            );

            res.json({
                success: true,
                data: enhancedEmployees,
                summary: {
                    totalActiveEmployees: enhancedEmployees.length,
                    totalTodayCustomers: enhancedEmployees.reduce((sum, emp) => sum + emp.todayPerformance.customersServed, 0),
                    totalTodayRevenue: enhancedEmployees.reduce((sum, emp) => sum + emp.todayPerformance.revenue, 0)
                }
            });
        } catch (error) {
            console.error('Error fetching employees:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch employees',
                details: error.message 
            });
        }
    }

    // Create new employee with reservoir assignment capabilities
    async createEmployee(req, res) {
        try {
            const { name, position, shift, phoneNumber, email, salary, assignedReservoirs = [] } = req.body;
            
            // Validate required fields
            if (!name || !position || !shift || !phoneNumber || !email || !salary) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'All required fields must be provided' 
                });
            }

            // Generate unique employee ID
            const lastEmployee = await Employee.findOne().sort({ employeeId: -1 });
            const newId = lastEmployee ? 
                String(parseInt(lastEmployee.employeeId.replace(/\D/g, '')) + 1).padStart(3, '0') : 
                '001';

            // Validate reservoir assignments
            if (assignedReservoirs.length > 0) {
                const validReservoirs = await Reservoir.find({
                    tankId: { $in: assignedReservoirs }
                });
                
                if (validReservoirs.length !== assignedReservoirs.length) {
                    return res.status(400).json({ 
                        success: false, 
                        error: 'One or more assigned reservoirs do not exist' 
                    });
                }
            }

            // Create employee
            const employee = new Employee({
                employeeId: `EMP${newId}`,
                name,
                position,
                shift,
                phoneNumber,
                email,
                salary,
                assignedReservoirs: assignedReservoirs
            });

            const savedEmployee = await employee.save();

            // Update reservoir assignments
            if (assignedReservoirs.length > 0) {
                await this._updateReservoirAssignments(assignedReservoirs, savedEmployee.employeeId, 'assign');
            }

            // Log activity
            await logActivity({
                type: 'EMPLOYEE_CREATED',
                employeeId: savedEmployee.employeeId,
                details: `New employee ${name} created with position ${position}`,
                timestamp: new Date()
            });

            // Send notification to reservoir controller about new assignment
            if (this.reservoirController && assignedReservoirs.length > 0) {
                this.reservoirController.notifyOperatorAssignment(assignedReservoirs, savedEmployee);
            }

            res.status(201).json({
                success: true,
                data: savedEmployee,
                message: 'Employee created successfully'
            });
        } catch (error) {
            console.error('Error creating employee:', error);
            if (error.code === 11000) {
                res.status(400).json({ 
                    success: false, 
                    error: 'Employee with this email or ID already exists' 
                });
            } else {
                res.status(400).json({ 
                    success: false, 
                    error: 'Failed to create employee',
                    details: error.message 
                });
            }
        }
    }

    // Update employee with reservoir reassignment
    async updateEmployee(req, res) {
        try {
            const { id } = req.params;
            const updateData = { ...req.body };
            const { assignedReservoirs } = updateData;
            
            // Find current employee
            const currentEmployee = await Employee.findOne({ employeeId: id });
            if (!currentEmployee) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'Employee not found' 
                });
            }

            // Handle reservoir reassignments if provided
            if (assignedReservoirs !== undefined) {
                // Validate new reservoir assignments
                if (assignedReservoirs.length > 0) {
                    const validReservoirs = await Reservoir.find({
                        tankId: { $in: assignedReservoirs }
                    });
                    
                    if (validReservoirs.length !== assignedReservoirs.length) {
                        return res.status(400).json({ 
                            success: false, 
                            error: 'One or more assigned reservoirs do not exist' 
                        });
                    }
                }

                // Remove from old assignments
                const oldAssignments = currentEmployee.assignedReservoirs || [];
                if (oldAssignments.length > 0) {
                    await this._updateReservoirAssignments(oldAssignments, id, 'unassign');
                }

                // Add to new assignments
                if (assignedReservoirs.length > 0) {
                    await this._updateReservoirAssignments(assignedReservoirs, id, 'assign');
                }
            }

            // Update employee
            const updatedEmployee = await Employee.findOneAndUpdate(
                { employeeId: id },
                updateData,
                { new: true, runValidators: true }
            );

            // Log activity
            await logActivity({
                type: 'EMPLOYEE_UPDATED',
                employeeId: id,
                details: `Employee ${updatedEmployee.name} updated`,
                changes: updateData,
                timestamp: new Date()
            });

            // Notify reservoir controller about assignment changes
            if (this.reservoirController && assignedReservoirs !== undefined) {
                this.reservoirController.notifyOperatorReassignment(
                    currentEmployee.assignedReservoirs || [],
                    assignedReservoirs,
                    updatedEmployee
                );
            }

            res.json({
                success: true,
                data: updatedEmployee,
                message: 'Employee updated successfully'
            });
        } catch (error) {
            console.error('Error updating employee:', error);
            res.status(400).json({ 
                success: false, 
                error: 'Failed to update employee',
                details: error.message 
            });
        }
    }

    // Delete employee with reservoir cleanup
    async deleteEmployee(req, res) {
        try {
            const { id } = req.params;
            
            const employee = await Employee.findOne({ employeeId: id });
            if (!employee) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'Employee not found' 
                });
            }

            // Remove from reservoir assignments
            if (employee.assignedReservoirs && employee.assignedReservoirs.length > 0) {
                await this._updateReservoirAssignments(employee.assignedReservoirs, id, 'unassign');
                
                // Notify reservoir controller
                if (this.reservoirController) {
                    this.reservoirController.notifyOperatorRemoval(employee.assignedReservoirs, employee);
                }
            }

            // Soft delete employee
            const deletedEmployee = await Employee.findOneAndUpdate(
                { employeeId: id },
                { 
                    active: false, 
                    assignedReservoirs: [],
                    deletedAt: new Date() 
                },
                { new: true }
            );

            // Log activity
            await logActivity({
                type: 'EMPLOYEE_DELETED',
                employeeId: id,
                details: `Employee ${employee.name} deactivated`,
                timestamp: new Date()
            });

            res.json({
                success: true,
                message: 'Employee deleted successfully',
                data: { employeeId: id, name: employee.name }
            });
        } catch (error) {
            console.error('Error deleting employee:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to delete employee',
                details: error.message 
            });
        }
    }

    // Get employee leaderboard with reservoir performance integration
    async getLeaderboard(req, res) {
        try {
            const { period = 'monthly', limit = 10 } = req.query;
            
            // Calculate date range based on period
            const dateRange = this._getDateRange(period);
            
            // Get employees with their performance data
            const employees = await Employee.find({ active: true }).lean();
            
            const leaderboardData = await Promise.all(
                employees.map(async (employee) => {
                    // Get transactions in the specified period
                    const transactions = await Transaction.find({
                        employeeId: employee.employeeId,
                        timestamp: { 
                            $gte: dateRange.start, 
                            $lte: dateRange.end 
                        }
                    });

                    const customersServed = transactions.length;
                    const totalRevenue = transactions.reduce((sum, t) => sum + t.totalAmount, 0);
                    
                    // Get fuel type distribution
                    const fuelDistribution = transactions.reduce((acc, t) => {
                        acc[t.fuelType] = (acc[t.fuelType] || 0) + t.quantity;
                        return acc;
                    }, {});

                    // Get assigned reservoir performance
                    const assignedReservoirs = await Reservoir.find({
                        assignedOperators: employee.employeeId
                    }).select('tankId fuelType currentLevel capacity');

                    // Calculate reservoir efficiency score
                    const reservoirEfficiency = this._calculateReservoirEfficiency(
                        assignedReservoirs, 
                        transactions
                    );

                    return {
                        ...employee,
                        periodPerformance: {
                            customersServed,
                            totalRevenue,
                            averageTransactionValue: customersServed > 0 ? (totalRevenue / customersServed) : 0,
                            fuelDistribution,
                            reservoirEfficiency
                        }
                    };
                })
            );

            // Sort by composite score (customers served + revenue efficiency + reservoir efficiency)
            const sortedLeaderboard = leaderboardData
                .map((emp, index) => {
                    const performanceScore = 
                        (emp.periodPerformance.customersServed * 0.4) +
                        (emp.periodPerformance.totalRevenue / 1000 * 0.4) +
                        (emp.periodPerformance.reservoirEfficiency * 0.2);
                    
                    return {
                        ...emp,
                        performanceScore: Math.round(performanceScore * 100) / 100
                    };
                })
                .sort((a, b) => b.performanceScore - a.performanceScore)
                .slice(0, parseInt(limit))
                .map((emp, index) => ({
                    ...emp,
                    rank: index + 1,
                    medal: index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '',
                    badge: this._getPerformanceBadge(emp.performanceScore, index)
                }));

            res.json({
                success: true,
                data: sortedLeaderboard,
                period,
                dateRange,
                summary: {
                    totalParticipants: employees.length,
                    averagePerformanceScore: sortedLeaderboard.length > 0 ? 
                        (sortedLeaderboard.reduce((sum, emp) => sum + emp.performanceScore, 0) / sortedLeaderboard.length) : 0
                }
            });
        } catch (error) {
            console.error('Error generating leaderboard:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to generate leaderboard',
                details: error.message 
            });
        }
    }

    // Record fuel transaction with automatic employee and reservoir updates
    async recordTransaction(req, res) {
        try {
            const { 
                employeeId, 
                customerId = 'WALK_IN', 
                fuelType, 
                quantity, 
                pricePerUnit,
                paymentMethod = 'Cash',
                vehicleNumber,
                customerPhone 
            } = req.body;

            // Validate required fields
            if (!employeeId || !fuelType || !quantity || !pricePerUnit) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Employee ID, fuel type, quantity, and price are required' 
                });
            }

            // Verify employee exists and is active
            const employee = await Employee.findOne({ 
                employeeId, 
                active: true 
            });
            
            if (!employee) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'Employee not found or inactive' 
                });
            }

            // Find appropriate reservoir
            const reservoir = await Reservoir.findOne({
                fuelType,
                status: 'Active',
                currentLevel: { $gte: quantity }
            });

            if (!reservoir) {
                return res.status(400).json({ 
                    success: false, 
                    error: `Insufficient ${fuelType} in available reservoirs` 
                });
            }

            // Calculate transaction details
            const totalAmount = quantity * pricePerUnit;
            const transactionId = `TXN${Date.now()}`;

            // Create transaction
            const transaction = new Transaction({
                transactionId,
                employeeId,
                customerId,
                fuelType,
                quantity,
                pricePerUnit,
                totalAmount,
                paymentMethod,
                reservoirId: reservoir.tankId,
                vehicleNumber,
                customerPhone
            });

            const savedTransaction = await transaction.save();

            // Update employee statistics
            await Employee.findOneAndUpdate(
                { employeeId },
                { 
                    $inc: { 
                        customersServed: 1,
                        'performance.totalRevenue': totalAmount,
                        'performance.totalQuantitySold': quantity
                    }
                }
            );

            // Update reservoir level through reservoir controller
            if (this.reservoirController) {
                await this.reservoirController.updateFuelLevel(
                    reservoir.tankId, 
                    -quantity, 
                    {
                        transactionId,
                        employeeId,
                        reason: 'FUEL_SALE'
                    }
                );
            }

            // Check for low fuel alert
            const updatedReservoir = await Reservoir.findOne({ tankId: reservoir.tankId });
            const fillPercentage = (updatedReservoir.currentLevel / updatedReservoir.capacity) * 100;
            
            if (fillPercentage < 20) {
                await sendAlert({
                    type: 'LOW_FUEL_WARNING',
                    severity: fillPercentage < 10 ? 'CRITICAL' : 'WARNING',
                    message: `${fuelType} level is ${Math.round(fillPercentage)}% in tank ${reservoir.tankId}`,
                    employeeId,
                    reservoirId: reservoir.tankId,
                    timestamp: new Date()
                });
            }

            res.status(201).json({
                success: true,
                data: {
                    transaction: savedTransaction,
                    employee: {
                        id: employee.employeeId,
                        name: employee.name,
                        newCustomerCount: employee.customersServed + 1
                    },
                    reservoir: {
                        id: reservoir.tankId,
                        newLevel: updatedReservoir.currentLevel,
                        fillPercentage: Math.round(fillPercentage)
                    }
                },
                message: 'Transaction recorded successfully'
            });

        } catch (error) {
            console.error('Error recording transaction:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to record transaction',
                details: error.message 
            });
        }
    }

    // Get employee performance analytics with reservoir insights
    async getEmployeeAnalytics(req, res) {
        try {
            const { employeeId } = req.params;
            const { period = 'monthly' } = req.query;

            const employee = await Employee.findOne({ employeeId });
            if (!employee) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'Employee not found' 
                });
            }

            const dateRange = this._getDateRange(period);

            // Get transaction analytics
            const transactions = await Transaction.find({
                employeeId,
                timestamp: { 
                    $gte: dateRange.start, 
                    $lte: dateRange.end 
                }
            });

            // Calculate analytics
            const analytics = await calculatePerformanceMetrics(employee, transactions, dateRange);

            // Get reservoir-specific performance
            const reservoirPerformance = await this._getReservoirPerformance(employeeId, dateRange);

            res.json({
                success: true,
                data: {
                    employee: {
                        id: employee.employeeId,
                        name: employee.name,
                        position: employee.position,
                        shift: employee.shift
                    },
                    period,
                    analytics,
                    reservoirPerformance,
                    recommendations: this._generateRecommendations(analytics, reservoirPerformance)
                }
            });

        } catch (error) {
            console.error('Error getting employee analytics:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to get employee analytics',
                details: error.message 
            });
        }
    }

    // Private helper methods
    _getReservoirStatus(currentLevel, capacity) {
        const percentage = (currentLevel / capacity) * 100;
        if (percentage <= 10) return 'Critical';
        if (percentage <= 30) return 'Low';
        if (percentage <= 70) return 'Medium';
        return 'Good';
    }

    _generateEmployeeAlerts(employee, reservoirStatus) {
        const alerts = [];
        
        // Check for low fuel in assigned reservoirs
        reservoirStatus.forEach(reservoir => {
            if (reservoir.fillPercentage <= 20) {
                alerts.push({
                    type: 'LOW_FUEL',
                    severity: reservoir.fillPercentage <= 10 ? 'CRITICAL' : 'WARNING',
                    message: `${reservoir.fuelType} level is ${reservoir.fillPercentage}% in assigned tank ${reservoir.tankId}`,
                    tankId: reservoir.tankId
                });
            }
        });

        return alerts;
    }

    async _updateReservoirAssignments(reservoirIds, employeeId, action) {
        const updateOperation = action === 'assign' ? 
            { $addToSet: { assignedOperators: employeeId } } :
            { $pull: { assignedOperators: employeeId } };

        await Reservoir.updateMany(
            { tankId: { $in: reservoirIds } },
            updateOperation
        );
    }

    _getDateRange(period) {
        const end = new Date();
        const start = new Date();
        
        switch (period) {
            case 'daily':
                start.setHours(0, 0, 0, 0);
                break;
            case 'weekly':
                start.setDate(start.getDate() - 7);
                break;
            case 'monthly':
                start.setMonth(start.getMonth() - 1);
                break;
            case 'yearly':
                start.setFullYear(start.getFullYear() - 1);
                break;
            default:
                start.setMonth(start.getMonth() - 1);
        }
        
        return { start, end };
    }

    _calculateReservoirEfficiency(reservoirs, transactions) {
        if (!reservoirs.length || !transactions.length) return 0;
        
        let totalEfficiency = 0;
        
        reservoirs.forEach(reservoir => {
            const reservoirTransactions = transactions.filter(t => 
                t.fuelType === reservoir.fuelType
            );
            
            if (reservoirTransactions.length > 0) {
                const avgTransactionSize = reservoirTransactions.reduce((sum, t) => sum + t.quantity, 0) / reservoirTransactions.length;
                const utilization = (reservoir.capacity - reservoir.currentLevel) / reservoir.capacity;
                totalEfficiency += (avgTransactionSize * utilization) * 100;
            }
        });
        
        return Math.round((totalEfficiency / reservoirs.length) * 100) / 100;
    }

    _getPerformanceBadge(score, rank) {
        if (rank === 0) return '⭐ Top Performer';
        if (score > 80) return '🔥 High Achiever';
        if (score > 60) return '💪 Strong Performer';
        if (score > 40) return '📈 Growing';
        return '🎯 Developing';
    }

    async _getReservoirPerformance(employeeId, dateRange) {
        const assignedReservoirs = await Reservoir.find({
            assignedOperators: employeeId
        });

        const performance = await Promise.all(
            assignedReservoirs.map(async (reservoir) => {
                const transactions = await Transaction.find({
                    employeeId,
                    fuelType: reservoir.fuelType,
                    timestamp: { 
                        $gte: dateRange.start, 
                        $lte: dateRange.end 
                    }
                });

                const totalQuantity = transactions.reduce((sum, t) => sum + t.quantity, 0);
                const totalRevenue = transactions.reduce((sum, t) => sum + t.totalAmount, 0);

                return {
                    tankId: reservoir.tankId,
                    fuelType: reservoir.fuelType,
                    quantitySold: totalQuantity,
                    revenue: totalRevenue,
                    transactions: transactions.length,
                    efficiency: this._calculateReservoirEfficiency([reservoir], transactions)
                };
            })
        );

        return performance;
    }

    _generateRecommendations(analytics, reservoirPerformance) {
        const recommendations = [];

        // Performance-based recommendations
        if (analytics.averageTransactionValue < 1000) {
            recommendations.push({
                type: 'PERFORMANCE',
                priority: 'MEDIUM',
                message: 'Consider upselling strategies to increase average transaction value',
                action: 'Review customer interaction techniques'
            });
        }

        // Reservoir-based recommendations
        reservoirPerformance.forEach(rp => {
            if (rp.efficiency < 50) {
                recommendations.push({
                    type: 'EFFICIENCY',
                    priority: 'HIGH',
                    message: `Improve efficiency for ${rp.fuelType} operations in tank ${rp.tankId}`,
                    action: 'Review fuel handling procedures'
                });
            }
        });

        return recommendations;
    }
}

module.exports = new EmployeeController();