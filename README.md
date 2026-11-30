# COMP 3810SEF Group Project 

## 1. Project Info
* *Project Name:* Stock System
* *Description:* This is a server-side application designed to manage inventory. It provides a secure login system (Local & Google OAuth) and allows authorized users to perform CRUD (Create, Read, Update, Delete) operations on stock items. It also provides RESTful APIs for external data manipulation.

## 2. Group Info
* *Group No.:* G080
* *Group Members & Workload Division:*
    * Chow Chin Lok (14461208) - Auth & OAuth
    * Tam Chun Ho (13600196) - README & Documentation
    * Zeng Chun Shing (14360108) - CRUD Web Pages
    * Lai Hon San (13329470) - CRUD Web Pages
    * Guo Yu Hui ([14294174]) - RESTful API & CURL Testing
    * Leader Yip Chin Shing (14447030) - optimize codebase & database Dev
## 3. Project File Intro
* *server.js*: The main entry point of the application. It sets up the Express server, connects to MongoDB, configures middleware (session, passport), and defines all the routes.
* *package.json*: Lists all the dependencies required to run this project (Express, Mongoose, EJS, Passport, bcryptjs, multer, etc.).
* *models/*: Contains the database schemas.
    * Stock.js: Defines the schema for inventory items (stockid, name, price, quantity).
    * User.js: Defines the schema for users (username, password, googleId, role).
* *public/*: Contains static files.
    * style.css: Custom CSS for a responsive and clean UI.
    * google-icon.png: Icon used for the Google OAuth login button.
* *views/*: Contains the EJS templates for rendering web pages:
    * login.ejs, signup.ejs: Authentication pages.
    * dashboard.ejs: Main landing page after login (shows admin/staff roles).
    * list.ejs: View all stock items.
    * find.ejs: Search for specific stock items by name.
    * create.ejs: Form to add new items.
    * edit.ejs: Form to update existing items.
    * delete.ejs: Page to confirm deletion of items.
    * details.ejs: Displays detailed info of a single item.

## 4. Operation Guides

### 4.1 Login / Signup / Logout
* *How to Signup (Create Account):*
    1. On the Login page, click the *"Signup"* link at the bottom.
    2. Enter your desired Name (username) and Password.
    3. Click the *"Create Account"* button.
    4. Once successful, you will be redirected to the Login page.
       
       ##if the username is already taken, it will show the error message to let user to pick another username##

       ##We are using the password hashing function (bcrypt) for the security, so user's password will not show on our database (password hashed)##
* *How to Login:*
    1. Navigate to http://localhost:25545/.
    2. *Local Login:* Enter your Name (username) and Password. Click the *"Login"* button.
    3. *OAuth Login:* Click the *"Continue with Google"* button to login using your Google account.
       
       ##if user used a non-registered account, it will show the error message 'Username not found; please register first！'##
       
       ##if user typed a wrong password for the account, it will show the error message 'Incorrect password, please try again!'##
* *How to Logout:*
    1. Click the red *"Logout"* button located at the top right corner of the navigation bar.

### 4.2 Dashboard Overview & Roles
* After logging in, you will see the Dashboard (dashboard.ejs).
* The navigation bar provides links to all operations: View Stock, Stock List, Add Stock, Edit Stock, and Delete Stock.
* *Role-based Access:*
    * *Admin:* Full permissions for Insert, Update, Delete, and Select.
    * *Staff:* Can only view (SELECT) inventory data. (Edit/Delete buttons are hidden).

### 4.3 CRUD Web Pages
* *Create (Insert):*
    1. Click *"Add Stock"* on the navigation bar.
    2. Fill in the Name, Price, and Quantity fields.
    3. Click the *"create"* button to submit.
* *Read (Select):*
    * *View All:* Click *"Stock List". Shows total count and item details. Click on the **Stock ID* to view details (/details).
    * *Search:* Click *"View Stock"* (/find). Enter the stock name and click *"Search"*.
* *Update:*
    1. Click *"Edit Stock"* on the nav bar, or click the *"edit"* link on the Details page.
    2. The form will be pre-filled. Modify the details.
    3. Click the *"update"* button to save.
* *Delete:*
    1. Click *"Delete Stock"* on the nav bar (or the red button in List view).
    2. Find the item and click the red *"Delete"* button.
    3. A confirmation prompt will appear, then click the confirm button to delete the stock.

### 4.4 User Management (Admin Only)
* Admins can manage user roles and accounts:

    1. View Users: Displays the total user count along with each user's name, email, and the current role ('admin' or 'staff').
    2. Update Role: Select a new role ('admin' or 'staff') from the dropdown menu next to the user and click *"Save"*.
    3. Delete User: Click the red *"Delete"* button to remove a user account.

     
 ### 4.5 Restful CRUD function
 * *Create (post):*
  curl -i -X POST "localhost:25545/api/stocks/Create" \
  -H "Content-Type: application/json" \
  -d '{"name":"apple","price":1.99,"quantity":10}'

    it will create apple.price is 1.99.the quantiy is 10
* *Read (get):*
   curl -i "localhost:25545/api/stocks?name=apple"

   it will get the stock name apple
* *Update (put):*
  curl -i -X PUT "localhost:25545/api/stocks/apple" \
  -H "Content-Type: application/json" \
  -d '{"price":2.49,"quantity":25}'

   it will update apple price to 2.49.quantity to 25
* *Delete (Delete):*
 curl -i -X DELETE "localhost:25545/api/stocks/apple"

   it will delete the stock name apple
