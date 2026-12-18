# CampusConnect Task Progress
✅ Project running (frontend:5173, backend:8082, MySQL local)
✅ Fixed frontend TS error in UserManagement
✅ Frontend dev server active via run-frontend.bat
✅ Backend active via run-backend.bat (ignore _sort/_order errors - Supabase legacy params ignored by TableController)

## Fix add user issue
- Issue: TableController insert fails on 'full_name' because frontend sends optional full_name=null, but AllowedEmail entity lacks field (schema has it nullable).
- Plan: Add full_name to AllowedEmail.java entity (minimal change).
- Dependent: None.
- Followup: Restart backend (mvnw.cmd spring-boot:run), test add user.
