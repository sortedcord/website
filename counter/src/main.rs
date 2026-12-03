use std::{
    env,
    fs::{self, File},
    io::{self, Write},
    path::PathBuf,
    sync::{Arc, Mutex},
};

use axum::{
    Router,
    extract::State,
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
    routing::post,
};

struct Counter {
    file: PathBuf,
    total: Mutex<u64>,
}

impl Counter {
    fn open(file: PathBuf) -> io::Result<Self> {
        let total = match fs::read_to_string(&file) {
            Ok(text) => text.trim().parse().map_err(io::Error::other)?,
            Err(error) if error.kind() == io::ErrorKind::NotFound => 0,
            Err(error) => return Err(error),
        };
        Ok(Self {
            file,
            total: Mutex::new(total),
        })
    }

    fn increment(&self) -> io::Result<u64> {
        let mut total = self
            .total
            .lock()
            .map_err(|_| io::Error::other("counter lock poisoned"))?;
        let next = total
            .checked_add(1)
            .ok_or_else(|| io::Error::other("counter overflow"))?;
        let mut temp = self.file.as_os_str().to_owned();
        temp.push(".tmp");
        // Replace the saved count atomically so an interrupted write doesn't erase it.
        let mut file = File::create(&temp)?;
        writeln!(file, "{next}")?;
        file.sync_all()?;
        fs::rename(temp, &self.file)?;
        *total = next;
        Ok(next)
    }
}

fn app(counter: Counter, origin: HeaderValue) -> Router {
    Router::new()
        .route("/count", post(count))
        .with_state((Arc::new(counter), origin))
}

async fn count(
    State((counter, origin)): State<(Arc<Counter>, HeaderValue)>,
    headers: HeaderMap,
) -> Response {
    if headers.get(header::ORIGIN) != Some(&origin) {
        return StatusCode::FORBIDDEN.into_response();
    }

    let mut response = match tokio::task::spawn_blocking(move || counter.increment()).await {
        Ok(Ok(total)) => (
            [(header::CONTENT_TYPE, "application/json")],
            format!(r#"{{"count":{total}}}"#),
        )
            .into_response(),
        error => {
            eprintln!("Could not update page count: {error:?}");
            StatusCode::INTERNAL_SERVER_ERROR.into_response()
        }
    };
    response
        .headers_mut()
        .insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let origin = env::var("SITE_ORIGIN").unwrap_or_else(|_| "https://adityagupta.dev".into());
    let file = env::var_os("COUNT_FILE").unwrap_or_else(|| "count.txt".into());
    let port = env::var("PORT")
        .unwrap_or_else(|_| "8080".into())
        .parse::<u16>()?;
    let bind = env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0".into());
    let app = app(Counter::open(file.into())?, origin.parse()?);
    let listener = tokio::net::TcpListener::bind((bind.as_str(), port)).await?;
    eprintln!("Page counter listening on {}", listener.local_addr()?);
    axum::serve(listener, app).await?;
    Ok(())
}

#[cfg(test)]
mod tests;
