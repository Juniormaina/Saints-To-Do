# SAINTS - THE FOLIO - QA TESTING & DOCUMENTATION

**Live App:** https://saints-the-folio.onrender.com/

**Tested By:** Innocent Mbedegwana - QA & Documentation

**Date:** 23 December 2026

**Device Used for Testing:** Phone + Laptop

**Submission Deadline:** Wednesday 10:34 PM

**Team:** Junior Antony Maina, Allison Rwamba, Okello Sam, Namvula Hamisi, Innocent Mbedegwana

## 1. APP OVERVIEW

Saints - The Folio is a live web application deployed on Render. Users can open the link, log in with their real account, view portfolio content, and access their account details. The app is designed to work on both desktop and mobile.

## 2. HOW TO USE THE APP

1. Open the live link: https://saints-the-folio.onrender.com/
2. Wait for the page to load
3. Log in with your real email and password
4. Browse the app pages
5. Stay logged in even after refresh - your details remain saved

## 3. QA TEST RESULTS

- Test 1 - Page Load - PASS - Loads normally, no delay, nothing looks broken
- Test 2 - Every Button - FAIL - My Account button at the bottom does NOT click
- Test 3 - Login Real vs Fake - PASS - Real password lets user in. Fake does not
- Test 4 - Login Persistence - PASS - After refresh, still logged in
- Test 5 - Fake Email Rejection - PASS - Shows Invalid email or User not found
- Test 6 - Navigation Menu - PARTIAL FAIL - Home, About, Portfolio, Contact NOT allowed
- Test 7 - Mobile Check - PASS - Logged in on mobile, details still saved

**Summary: 5 PASS, 2 FAIL / PARTIAL FAIL**

## 4. BUGS FOUND

### Bug 1 - HIGH - My Account Button Inaccessible

- Location: Bottom of page
- Expected: Clicking My Account should open account page
- Actual: Button does not click, user cannot access My Account
- Impact: Users cannot manage their account

### Bug 2 - HIGH - Navigation Menu Not Working

- Location: Main Menu - Home, About, Portfolio, Contact
- Expected: Each menu item should open its page
- Actual: Home, About, Portfolio, Contact are not allowed / Menu does not work
- Impact: Users cannot navigate through the app

## 5. WHAT WORKS WELL

- Fast, normal page load with no broken layout
- Secure login - real credentials work, fake emails are correctly rejected
- Login persistence works - user stays logged in after refresh
- Mobile responsive - no cut-off text, details remain saved

## 6. RECOMMENDATION

App is NOT 100% ready for final submission until Bug 1 and Bug 2 are fixed.

Please fix:

1. Make My Account button clickable
2. Fix Menu navigation for Home, About, Portfolio, Contact

Once those 2 are fixed, the app is ready to submit. All login, security, and mobile tests are passing.

**QA Signed Off By: Innocent Mbedegwana**
