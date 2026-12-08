from flask import Flask, render_template

app = Flask(
    __name__,
    template_folder="app/templates",
    static_folder="app/static"
)

# UI Preview Only
mock_movies = [
    {
        "id": 1,
        "tmdb_id": 157336,
        "title": "Interstellar",
        "release_year": 2014,
        "poster_url": "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
        "vote_average": 8.7,
        "status": "watched",
        "rating": 9,
        "notes": "Amazing movie! The story and soundtrack were unforgettable."
    },
    {
        "id": 2,
        "tmdb_id": 27205,
        "title": "Inception",
        "release_year": 2010,
        "poster_url": "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
        "vote_average": 8.4,
        "status": "planned",
        "rating": None,
        "notes": "Want to watch this over the weekend."
    },
    {
        "id": 3,
        "tmdb_id": 120467,
        "title": "The Grand Budapest Hotel",
        "release_year": 2014,
        "poster_url": "https://image.tmdb.org/t/p/w500/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg",
        "vote_average": 8.0,
        "status": "watched",
        "rating": 10,
        "notes": "Loved the visuals, colours and the characters."
    },
    {
        "id": 4,
        "tmdb_id": 693134,
        "title": "Dune: Part Two",
        "release_year": 2024,
        "poster_url": "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
        "vote_average": 8.5,
        "status": "planned",
        "rating": None,
        "notes": None
    }
]

@app.route("/")
def home():
    return render_template("index.html", movies=mock_movies)

@app.route("/personal")
def personal():
    return render_template("personal.html", movies=mock_movies)
    # return render_template("personal.html", movies=[]) # test for empty watchlist

@app.route("/login")
def login():
    return render_template("login.html")

@app.route("/register")
def register():
    return render_template("register.html")

if __name__ == "__main__":
    app.run(debug=True, port=5001)
