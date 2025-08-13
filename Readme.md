# AI Fuel Station Management System

A comprehensive fuel station management system with AI-powered analytics, employee tracking, reservoir management, and real-time pricing.

## 🚀 Features

### 🏠 Dashboard
- Real-time overview of station operations
- Key performance indicators (KPIs)
- Quick navigation to all modules
- Live customer and revenue tracking

### 👥 Employee Management
- Add, edit, and delete employees
- Track employee performance
- Shift management
- Customer service metrics

### ⛽ Reservoir Management
- Monitor fuel levels in real-time
- Tank capacity tracking
- Refill management
- Low fuel alerts

### 🏆 Employee Leaderboard
- Performance-based ranking
- Customer service tracking
- Gamification elements
- Monthly/weekly leaderboards

### 💰 Real-time Fuel Prices
- Live price updates
- Multiple fuel types support
- Price history tracking
- Market rate integration

## 📋 Prerequisites

- Node.js (v16.0.0 or higher)
- npm (v8.0.0 or higher)
- Modern web browser
- Internet connection (for real-time features)

## 🛠️ Installation

1. **Clone or Download the project files**
   ```bash
   mkdir ai-fuel-station
   cd ai-fuel-station
   ```

2. **Create the project structure**
   ```
   ai-fuel-station/
   ├── server.js
   ├── package.json
   ├── public/
   │   └── index.html
   ├── config/
   │   └── database.js
   └── README.md
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Create environment file**
   ```bash
   echo "PORT=3000
   NODE_ENV=development
   JWT_SECRET=your-secret-key-here
   DB_CONNECTION=mongodb://localhost:27017/fuel-station" > .env
   ```

5. **Start the application**
   ```bash
   # Development mode with auto-restart
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - API Documentation: http://localhost:3000/api

## 🌐 API Endpoints

### Dashboard
- `GET /api/dashboard` - Get dashboard overview
- `GET /api/analytics/daily` - Daily analytics
- `GET /api/analytics/weekly` - Weekly analytics

### Employee Management
- `GET /api/employees` - List all employees
- `POST /api/employees` - Add new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee
- `GET /api/employees/leaderboard` - Employee leaderboard

### Reservoir Management
- `GET /api/reservoirs` - List all reservoirs
- `POST /api/reservoirs` - Add new reservoir
- `PUT /api/reservoirs/:id` - Update reservoir
- `POST /api/reservoirs/:id/refill` - Refill reservoir
- `GET /api/inventory/alerts` - Get low fuel alerts

### Fuel Prices
- `GET /api/prices` - Get current prices
- `PUT /api/prices` - Update prices manually
- `POST /api/prices/update` - Update from external API

### Transactions
- `POST /api/transactions` - Record new transaction

### System
- `GET /api/backup` - Backup system data
- `POST /api/restore` - Restore system data

## 📱 Frontend Features

### Responsive Design
- Mobile-first approach
- Tablet and desktop optimized
- Touch-friendly interface
- Cross-browser compatibility

### User Interface
- Modern glassmorphism design
- Smooth animations and transitions
- Interactive dashboards
- Real-time data updates

### Accessibility
- WCAG 2.1 compliant
- Keyboard navigation
- Screen reader friendly
- High contrast support

## 🔧 Configuration

### Database Configuration (Optional)
Replace in-memory storage with MongoDB:

```javascript
// config/database.js
const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.DB_CONNECTION);
        console.log('MongoDB connected successfully');
    } catch (error) {
        console.error('Database connection failed:', error);
        process.exit(1);
    }
};

module.exports = connectDB;
```

### Environment Variables
Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key
DB_CONNECTION=mongodb://localhost:27017/fuel-station
FUEL_PRICE_API_KEY=your-api-key
FUEL_PRICE_API_URL=https://api.fuelprices.com/v1/prices
```

## 🚦 Usage Examples

### Adding an Employee
```javascript
// Frontend JavaScript
async function addEmployee(employeeData) {
    const response = await fetch('/api/employees', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(employeeData)
    });
    return await response.json();
}
```

### Recording a Transaction
```javascript
// Record fuel sale
async function recordSale(saleData) {
    const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            employeeId: '001',
            fuelType: 'Petrol',
            quantity: 25.5,
            amount: 2613.75
        })
    });
    return await response.json();
}
```

## 📊 Data Models

### Employee Model
```javascript
{
    id: String,
    name: String,
    position: String, // 'Pump Operator', 'Cashier', 'Supervisor', 'Manager'
    shift: String,    // 'Morning', 'Evening', 'Night'
    customersServed: Number,
    active: Boolean
}
```

### Reservoir Model
```javascript
{
    id: String,
    fuelType: String, // 'Petrol', 'Diesel', 'CNG', 'Electric'
    capacity: Number,
    currentLevel: Number,
    lastRefill: Date
}
```

### Transaction Model
```javascript
{
    id: String,
    employeeId: String,
    customerId: String,
    fuelType: String,
    quantity: Number,
    amount: Number,
    timestamp: Date
}
```

## 🔐 Security Features

- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration
- Rate limiting
- Error handling

## 📈 Performance Optimizations

- Efficient data structures
- Caching mechanisms
- Compressed responses
- Minified assets
- Database indexing
- Lazy loading

## 🧪 Testing

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- --testPathPattern=employees

# Watch mode
npm test -- --watch
```

## 🚀 Deployment

### Heroku Deployment
```bash
heroku create ai-fuel-station
heroku config:set NODE_ENV=production
git push heroku main
```

### Docker Deployment
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 🔄 Real-time Features

The system includes several real-time features:
- Live customer count updates
- Real-time revenue tracking
- Fuel level monitoring
- Price updates
- Employee performance metrics

## 📝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Email: support@aifuelstation.com
- Documentation: https://docs.aifuelstation.com

## 🔮 Future Enhancements

- AI-powered demand forecasting
- Mobile app integration
- IoT sensor integration
- Advanced analytics dashboard
- Multi-location support
- Customer loyalty program
- Inventory automation
- Smart pricing algorithms

---