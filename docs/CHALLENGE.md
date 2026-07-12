# NodeJS Developer Challenge: Quiz Engine API

## Overview

Build a simple backend API for a quiz engine. This system should allow:

- Admins to create quizzes and questions.
- Users to register, log in, take quizzes, and see their results.

## Core Requirements

### Tech Stack

- Use any database (for example, MongoDB, PostgreSQL, or SQLite).
- Use any Node.js framework—or none—as long as the code is clean, modular, and easy to scale in a microservices environment.

### User Roles

- Two types of users: `admin` and `user`.
- Admins can manage quizzes and questions.
- Users can take quizzes.

### Quiz Management (Admin Only)

- Create, update, and delete a quiz.
- Add multiple-choice questions to a quiz. Each question has:
  - `question_text`
  - `options[]`
  - `correct_option_index`

### Taking a Quiz (User Only)

- List available quizzes.
- Start a quiz and fetch questions without correct answers.
- Submit answers and receive:
  - A score (for example, `7/10`).
  - A list of correct and incorrect answers.

### Result Tracking

- Store results per user.
- Provide an endpoint to list quiz history with scores.

## Bonus Points

- Additional functionality: a time limit per quiz and quiz retakes with each attempt tracked.
- Swagger/OpenAPI documentation.
- Basic test coverage (for example, using Jest).
- TypeScript.
- An application structure that reflects real-world microservice separation.

## Submission Guidelines

- Provide the code in a GitHub repository.
- Provide clear setup and usage instructions in a README.
- Include clear instructions for setting up and running the application.
- Mention potential improvements or extensions you would add given more time.

## Evaluation Criteria

- Code structure and readability.
- API design and REST principles.
- Authentication and role handling.
- Data modeling and validation.
- Handling edge cases, such as invalid answers and duplicate submissions.
- Bonus features and documentation.

## Timeline

This task is designed to take around 5–8 hours. If you encounter any difficulties or have any questions, feel free to reach out.
