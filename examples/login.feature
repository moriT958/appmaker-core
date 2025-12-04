Feature: User Login
  As a user
  I want to log in to the application
  So that I can access my account

  Background:
    Given the application is running
    And I am on the login page

  Scenario: Successful login with valid credentials
    Given I have a valid account with email "user@example.com"
    When I enter my email "user@example.com"
    And I enter my password "SecurePass123"
    And I click the "Login" button
    Then I should see the dashboard page
    And I should see a welcome message "Welcome back"

  Scenario: Failed login with invalid password
    Given I have an account with email "user@example.com"
    When I enter my email "user@example.com"
    And I enter an incorrect password "WrongPassword"
    And I click the "Login" button
    Then I should see an error message "Invalid credentials"
    And I should remain on the login page
