# Third-Party Credits and Licenses

This project uses the following open source software:

## Core Dependencies

| Package | License | Description |
|---------|---------|-------------|
| [Next.js](https://nextjs.org/) | MIT | React framework for production |
| [React](https://reactjs.org/) | MIT | JavaScript library for user interfaces |
| [React DOM](https://reactjs.org/) | MIT | React package for working with the DOM |
| [Stripe](https://stripe.com/) | MIT | Payment processing SDK |
| [Micro](https://github.com/vercel/micro) | MIT | Asynchronous HTTP microservices |

## Dev Dependencies

| Package | License | Description |
|---------|---------|-------------|
| [ESLint](https://eslint.org/) | MIT | JavaScript linter |
| [eslint-config-next](https://nextjs.org/) | MIT | ESLint configuration for Next.js |

## How to Generate Full License Report

Run one of these commands in the `frontend/nextjs` directory:

```bash
# Generate JSON report of all licenses
yarn licenses

# View license summary
yarn licenses:summary
```

## Attribution Requirements by License Type

### MIT License
Most of our dependencies use the MIT License, which requires:
- Include the copyright notice in distributions
- Include the license text in distributions

### Apache 2.0 License
Some dependencies may use Apache 2.0, which requires:
- Include the copyright notice
- Include the license text
- State any changes made
- Include NOTICE file if present

## Displaying Credits in Your Application

To create a credits page in your app, you can:

1. Generate licenses.json: `yarn licenses`
2. Import and display in a page component
3. Link to this CREDITS.md file

---

*This file should be updated when adding new dependencies.*
