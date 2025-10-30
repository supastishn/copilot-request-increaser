const express = require('express');
const { spawn } = require('child_process');

const app = express();
const port = 4000;

app.get('/user-input', (req, res) => {
    // This command will prompt for user input in the terminal where the server is running.
    // It will wait for up to 60 seconds.
    const command = 'read -t 60 -p "Please enter your input and press Enter: " && echo "$REPLY"';
    
    // We spawn a bash shell to execute the 'read' command.
    const child = spawn('bash', ['-c', command], {
        // We need to inherit stdin from the parent process so that `read` can receive terminal input.
        // stdout is piped so we can capture the result.
        // stderr is inherited to see any errors in the server console.
        stdio: ['inherit', 'pipe', 'inherit']
    });

    let stdoutData = '';
    child.stdout.on('data', (data) => {
        stdoutData += data.toString();
    });

    child.on('close', (code) => {
        // The `read` command with `-t` flag exits with a non-zero status code on timeout (usually > 128).
        // If the exit code is not 0, we assume it timed out or another error occurred.
        if (code !== 0) {
            res.send('no response provided');
        } else {
            // If successful, send the captured input, trimmed of any trailing newline.
            res.send(stdoutData.trim());
        }
    });

    child.on('error', (err) => {
        // This handles errors in spawning the process itself.
        console.error('Failed to start subprocess.', err);
        res.status(500).send('Internal Server Error');
    });
});

app.listen(port, () => {
    console.log(`Server is running. Open a new terminal and try:`);
    console.log(`curl http://localhost:${port}/user-input`);
});
