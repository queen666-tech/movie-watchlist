# MOVIELIST _(movie-watchlist)_

A movie discovery and personal watchlist web application built for QMUL ECS781P Cloud Computing mini project.

## Table of Contents

- [Background](#background)
- [Tech Stack](#tech-stack)
- [Install](#install)
- [Usage](#usage)
- [System Architecture](#system-architecture)
- [Security](#security)
- [Cloud Deployment & Scaling](#cloud-deployment--scaling)
- [API](#api)
- [Contributors](#contributors)

## Background

MOVIELIST is a web application that allows users to discover movies, search for movie information, and manage their personal watchlists.

The application integrates the **TMDB API** to retrieve movie information and uses a **Flask REST API** to manage user accounts and watchlist operations. User data is stored in a cloud-hosted **Supabase PostgreSQL** database.

The project demonstrates RESTful web services, external API integration, cloud database persistence, authentication, and cloud deployment.

### Movie Discovery

- Browse popular movies retrieved from TMDB.
- Search for movies by title.
- View movie information, including posters, release years, and ratings.
- Navigate movie results using pagination.

### Personal Watchlist

- Add movies to a personal watchlist.
- Mark movies as want to watch or watched.
- Add personal ratings and notes.
- Edit and remove watchlist entries.
- Access watchlist data through authenticated REST API endpoints.

### User Accounts

- Register a new account.
- Log in and log out using Flask-Login session management.
- View account information.
- Update usernames through the account settings interface.
- Change passwords through the account settings interface after verifying the current password.
- Passwords are securely hashed before being stored in the database.
- Account updates are handled through authenticated REST API endpoints using PATCH requests.

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript, Bootstrap, Jinja2 |
| Backend | Python, Flask |
| External API | The Movie Database (TMDB) |
| Database | Supabase PostgreSQL |
| Authentication | Flask-Login, Werkzeug Password Hashing |
| Containerisation | Docker |
| Cloud Infrastructure | GCP / GKE deployment |

## Install

Requires **Python 3**, **pip**, and access to a TMDB API token and the project database.

```bash
git clone https://github.com/queen666-tech/movie-watchlist.git
cd movie-watchlist
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file in the project root with `SECRET_KEY`, `DATABASE_URL`, and `TMDB_READ_TOKEN`. **Do not commit `.env` or credentials.**

## Usage

### Local Development

Start the Flask application from the repository root:

**Windows (PowerShell)**
```powershell
.\.venv\Scripts\python.exe run.py
```

**macOS / Linux**
```bash
./.venv/bin/python run.py
```

Open the application in your browser: http://127.0.0.1:8000

### Docker

The Dockerfile package the flask application and its dependencies. The container runs ```run.sh```, which start Gunicorn on port 8080 and loads the flask from run.py. Build the image from the repo with  code below:

```
docker build --build-arg GIT_COMMIT="$(git rev-parse HEAD)" -t framelist:local .
```


### Cloud Deployment

Framelist runs on GKE using ```c82eb4d-docker``` image tag from Artifact Registry.Before deploying, create the ```framelist-runtime``` Secret with ```DATABASE_URL```, ```TMDB_READ_TOKEN```, ```SECRET_KEY```, and the ```framelist-db-ca``` ConfigMap with the Supabase CA certificate. Applying manifests YAML files in kubernetes.
### Typical User Flow

1. Browse popular movies or search by title.
2. Register or log in to manage a personal watchlist.
3. Add a movie, update its status/rating/notes, or remove it.

## System Architecture

MOVIELIST uses a Flask-based client-server architecture, integrating the TMDB API for movie data and Supabase PostgreSQL for persistent storage.

```text
                 User / Browser
                       |
                       v
            Frontend (HTML/CSS/JS)
                       |
                       v
                Flask REST API
                  /         \
                 v           v
             TMDB API    Supabase
                         PostgreSQL
```

## Security

- **Authentication:** Flask-Login manages user sessions and protects account-specific endpoints.
- **Password Security:** Passwords are securely hashed using Werkzeug.
- **CSRF Protection:** State-changing requests require valid CSRF tokens.
- **Access Control:** Watchlist operations are restricted to the authenticated user.
- **HTTPS:** Nginx on the Compute Engine VM redirects HTTP requests to HTTPS and preserves the original request path. It uses a Let's Encrypt certificate issued through Certbot, with automatic renewal scheduled on the VM.
- **Database Permissions:** The application uses a restricted PostgreSQL role (framelist_app) with specific table and column permissions rather than unrestricted database access through an administrator role.
- **Secure Database Functions:** Registration and login lookup use controlled database functions (lookup_user_for_login) and (register_user) to allow necessary operations without granting unrestricted access to the users table.
- **Row-Level Security (RLS):** PostgreSQL RLS policies restrict users to accessing and modifying their own watchlist entries and account information.

## Cloud Deployment & Scaling


MOVIELIST uses Docker for containerisation and Google Kubernetes Engine (GKE) for cloud deployment.

- **Docker:** Packages the Flask application and its dependencies into a container image.
- **Nginx:** runs on the Compute Engine VM, terminates HTTPS, and forwards requests over HTTP to the internal GKE load balancer. See the [Nginx configuration template](deploy/nginx/movie-watchlist.conf.example).
- **Kubernetes:** Manages application deployments and multiple replicas.
- **Load Balancing:** Distributes incoming requests across application instances.
- **Autoscaling:** Adjusts the number of replicas based on workload.

The Horizontal Pod Autoscaler targets 25% CPU utilisation and allows between one and four application pods. During the HTTPS homepage load test, the deployment scaled from one pod to three and returned to one after traffic dropped. The test is defined in deploy/kubernetes/framelist-https-load.yaml.

## API

MOVIELIST provides RESTful APIs for movie discovery, user authentication, and personal watchlist management.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/movies/popular` | Get popular movies |
| GET | `/api/movies/search?q={query}` | Search movies by title |
| GET | `/api/movies/{movie_id}` | Get movie details |
| GET | `/api/watchlist` | Get the user's watchlist |
| GET | `/api/watchlist/{item_id}` | Get a watchlist entry |
| POST | `/api/watchlist` | Add a movie to the watchlist |
| PUT / PATCH | `/api/watchlist/{item_id}` | Update a watchlist entry |
| DELETE | `/api/watchlist/{item_id}` | Delete a watchlist entry |
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Get the current user |
| GET | `/api/auth/csrf` | Get a CSRF token |
| PATCH | `/api/auth/username` | Update username |
| PATCH | `/api/auth/password` | Change password |

## Contributors

| Name | Student ID | Individual contributions | Time Stamp|
| --- | --- | --- | ---|
| Kuan-I Liu | 260775717 |Built a Docker image for the Flask application using the project’s Dockerfile and run.sh, pushed it to Google Artifact Registry, and deployed it to GKE. Configured the Kubernetes Deployment, its readiness probe, and an internal LoadBalancer Service. Set up Nginx on a Compute Engine VM to serve application via HTTPS with a 308 response and forward requests to the internal GKE load balancer. Obtained a Let’s Encrypt certificate for the VM’s public IP using Certbot and configured automatic renewal. Configured the Horizontal Pod Autoscaler. Ran load tests through the public HTTPS endpoint and observed the application scale.| 15:53-END |
| Shitao Tan | 260735076 | Integrated the TMDB external REST API for movie search and retrieval.Developed RESTful Watchlist APIs, focusing on Create, Read and Delete operations.Implemented Supabase cloud database integration.Implemented user authentication and application security, including password hashing, session authentication, CSRF protection and access control. | 4.07-10.42 |
| Weiting Wang | 260668213 | Designed and developed the responsive frontend UI, including movie discovery, watchlist management, authentication and account pages, with REST API integration. Also prepared the initial drafts of the README file and demo presentation slides. | 0:00-4:00 |
| Mika Martin | 260987206 | Finished implemenation of PostgreSQL Row-Level Security (RLS) on both the users and watchlist tables. Configured RLS policies to ensure users can only access and modify their own watchlist entries and account records. Configured a restricted database application role (framelist_app) with specific database permissions, rather than relying on an unrestricted administrator account. Implemented column-level permissions on the users table, restricting account updates to the username and password hash fields. Implemented controlled PostgreSQL functions for "register_user" and "lookup_user_for_login", allowing necessary account operations without granting unrestricted access to the users table.  Implemented Flask API endpoints for updating usernames and passwords using HTTP PATCH requests. Implemented verification of the user's existing password before allowing a password change. Connected the authenticated Flask user session to PostgreSQL by passing the current user's ID into the database context, allowing RLS policies to enforce user-specific access restrictions.  Connected the account settings interface to the Flask backend, allowing users to update their usernames and passwords through the application. Integrated the frontend with the new PATCH endpoints using JavaScript asynchronous API requests. Implemented frontend password validation, including password confirmation checks. Included success and error handling to provide feedback when account updates succeed or fail. Tested the functionality to verify that username and password changes persist in PostgreSQL and that incorrect current passwords are rejected. | 7:10-7:30, 10:47-13:44 |
