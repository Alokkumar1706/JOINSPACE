import React, { useEffect, useRef, useState } from 'react'
import io from "socket.io-client";
import { Badge, IconButton, TextField } from '@mui/material';
import { Button } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import server from '../environment';

const server_url = server;

var connections = {};

const peerConfigConnections = {
    "iceServers": [
        { "urls": "stun:stun.l.google.com:19302" }
    ]
}

export default function VideoMeetComponent() {

    var socketRef = useRef();
    let socketIdRef = useRef();

    let localVideoref = useRef();

    let [videoAvailable, setVideoAvailable] = useState(true);

    let [audioAvailable, setAudioAvailable] = useState(true);

    let [video, setVideo] = useState([]);

    let [audio, setAudio] = useState();

    let [screen, setScreen] = useState();

    let [showModal, setModal] = useState(true);

    let [screenAvailable, setScreenAvailable] = useState();

    let [messages, setMessages] = useState([])

    let [message, setMessage] = useState("");

    let [newMessages, setNewMessages] = useState(3);

    let [askForUsername, setAskForUsername] = useState(true);

    let [username, setUsername] = useState("");

    const videoRef = useRef([])

    let [videos, setVideos] = useState([])

    // TODO
    // if(isChrome() === false) {


    // }

    useEffect(() => {
        console.log("HELLO")
        getPermissions();

    })

    let getDislayMedia = () => {
        if (screen) {
            if (navigator.mediaDevices.getDisplayMedia) {
                navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
                    .then(getDislayMediaSuccess)
                    .then((stream) => { })
                    .catch((e) => console.log(e))
            }
        }
    }

    const getPermissions = async () => {
        try {
            const videoPermission = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoPermission) {
                setVideoAvailable(true);
                console.log('Video permission granted');
            } else {
                setVideoAvailable(false);
                console.log('Video permission denied');
            }

            const audioPermission = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (audioPermission) {
                setAudioAvailable(true);
                console.log('Audio permission granted');
            } else {
                setAudioAvailable(false);
                console.log('Audio permission denied');
            }

            if (navigator.mediaDevices.getDisplayMedia) {
                setScreenAvailable(true);
            } else {
                setScreenAvailable(false);
            }

            if (videoAvailable || audioAvailable) {
                const userMediaStream = await navigator.mediaDevices.getUserMedia({ video: videoAvailable, audio: audioAvailable });
                if (userMediaStream) {
                    window.localStream = userMediaStream;
                    if (localVideoref.current) {
                        localVideoref.current.srcObject = userMediaStream;
                    }
                }
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        if (video !== undefined && audio !== undefined) {
            getUserMedia();
            console.log("SET STATE HAS ", video, audio);

        }


    }, [video, audio])
    let getMedia = () => {
        setVideo(videoAvailable);
        setAudio(audioAvailable);
        connectToSocketServer();

    }




    let getUserMediaSuccess = (stream) => {
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                console.log(description)
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setVideo(false);
            setAudio(false);

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            for (let id in connections) {
                connections[id].addStream(window.localStream)

                connections[id].createOffer().then((description) => {
                    connections[id].setLocalDescription(description)
                        .then(() => {
                            socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                        })
                        .catch(e => console.log(e))
                })
            }
        })
    }

    let getUserMedia = () => {
        if ((video && videoAvailable) || (audio && audioAvailable)) {
            navigator.mediaDevices.getUserMedia({ video: video, audio: audio })
                .then(getUserMediaSuccess)
                .then((stream) => { })
                .catch((e) => console.log(e))
        } else {
            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { }
        }
    }





    let getDislayMediaSuccess = (stream) => {
        console.log("HERE")
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setScreen(false)

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            getUserMedia()

        })
    }

    let gotMessageFromServer = (fromId, message) => {
        var signal = JSON.parse(message)

        if (fromId !== socketIdRef.current) {
            if (signal.sdp) {
                connections[fromId].setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(() => {
                    if (signal.sdp.type === 'offer') {
                        connections[fromId].createAnswer().then((description) => {
                            connections[fromId].setLocalDescription(description).then(() => {
                                socketRef.current.emit('signal', fromId, JSON.stringify({ 'sdp': connections[fromId].localDescription }))
                            }).catch(e => console.log(e))
                        }).catch(e => console.log(e))
                    }
                }).catch(e => console.log(e))
            }

            if (signal.ice) {
                connections[fromId].addIceCandidate(new RTCIceCandidate(signal.ice)).catch(e => console.log(e))
            }
        }
    }




    let connectToSocketServer = () => {
        socketRef.current = io.connect(server_url, { secure: false })

        socketRef.current.on('signal', gotMessageFromServer)

        socketRef.current.on('connect', () => {
            socketRef.current.emit('join-call', window.location.href)
            socketIdRef.current = socketRef.current.id

            socketRef.current.on('chat-message', addMessage)

            socketRef.current.on('user-left', (id) => {
                setVideos((videos) => videos.filter((video) => video.socketId !== id))
            })

            socketRef.current.on('user-joined', (id, clients) => {
                clients.forEach((socketListId) => {

                    connections[socketListId] = new RTCPeerConnection(peerConfigConnections)
                    // Wait for their ice candidate       
                    connections[socketListId].onicecandidate = function (event) {
                        if (event.candidate != null) {
                            socketRef.current.emit('signal', socketListId, JSON.stringify({ 'ice': event.candidate }))
                        }
                    }

                    // Wait for their video stream
                    connections[socketListId].onaddstream = (event) => {
                        console.log("BEFORE:", videoRef.current);
                        console.log("FINDING ID: ", socketListId);

                        let videoExists = videoRef.current.find(video => video.socketId === socketListId);

                        if (videoExists) {
                            console.log("FOUND EXISTING");

                            // Update the stream of the existing video
                            setVideos(videos => {
                                const updatedVideos = videos.map(video =>
                                    video.socketId === socketListId ? { ...video, stream: event.stream } : video
                                );
                                videoRef.current = updatedVideos;
                                return updatedVideos;
                            });
                        } else {
                            // Create a new video
                            console.log("CREATING NEW");
                            let newVideo = {
                                socketId: socketListId,
                                stream: event.stream,
                                autoplay: true,
                                playsinline: true
                            };

                            setVideos(videos => {
                                const updatedVideos = [...videos, newVideo];
                                videoRef.current = updatedVideos;
                                return updatedVideos;
                            });
                        }
                    };


                    // Add the local video stream
                    if (window.localStream !== undefined && window.localStream !== null) {
                        connections[socketListId].addStream(window.localStream)
                    } else {
                        let blackSilence = (...args) => new MediaStream([black(...args), silence()])
                        window.localStream = blackSilence()
                        connections[socketListId].addStream(window.localStream)
                    }
                })

                if (id === socketIdRef.current) {
                    for (let id2 in connections) {
                        if (id2 === socketIdRef.current) continue

                        try {
                            connections[id2].addStream(window.localStream)
                        } catch (e) { }

                        connections[id2].createOffer().then((description) => {
                            connections[id2].setLocalDescription(description)
                                .then(() => {
                                    socketRef.current.emit('signal', id2, JSON.stringify({ 'sdp': connections[id2].localDescription }))
                                })
                                .catch(e => console.log(e))
                        })
                    }
                }
            })
        })
    }

    let silence = () => {
        let ctx = new AudioContext()
        let oscillator = ctx.createOscillator()
        let dst = oscillator.connect(ctx.createMediaStreamDestination())
        oscillator.start()
        ctx.resume()
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false })
    }
    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height })
        canvas.getContext('2d').fillRect(0, 0, width, height)
        let stream = canvas.captureStream()
        return Object.assign(stream.getVideoTracks()[0], { enabled: false })
    }

    let handleVideo = () => {
        setVideo(!video);
        // getUserMedia();
    }
    let handleAudio = () => {
        setAudio(!audio)
        // getUserMedia();
    }

    useEffect(() => {
        if (screen !== undefined) {
            getDislayMedia();
        }
    }, [screen])
    let handleScreen = () => {
        setScreen(!screen);
    }

    let handleEndCall = () => {
        try {
            let tracks = localVideoref.current.srcObject.getTracks()
            tracks.forEach(track => track.stop())
        } catch (e) { }
        window.location.href = "/"
    }

    let openChat = () => {
        setModal(true);
        setNewMessages(0);
    }
    let closeChat = () => {
        setModal(false);
    }
    let handleMessage = (e) => {
        setMessage(e.target.value);
    }

    const addMessage = (data, sender, socketIdSender) => {
        setMessages((prevMessages) => [
            ...prevMessages,
            { sender: sender, data: data }
        ]);
        if (socketIdSender !== socketIdRef.current) {
            setNewMessages((prevNewMessages) => prevNewMessages + 1);
        }
    };



    let sendMessage = () => {
        console.log(socketRef.current);
        socketRef.current.emit('chat-message', message, username)
        setMessage("");

        // this.setState({ message: "", sender: username })
    }

    
    let connect = () => {
        setAskForUsername(false);
        getMedia();
    }


    return (
        <div>

            {askForUsername === true ?

                <div>


                    <h2>Enter into Lobby </h2>
                    <TextField id="outlined-basic" label="Username" value={username} onChange={e => setUsername(e.target.value)} variant="outlined" />
                    <Button variant="contained" onClick={connect}>Connect</Button>


                    <div>
                        <video ref={localVideoref} autoPlay muted></video>
                    </div>

                </div> :


                <div className={styles.meetVideoContainer}>

                    {showModal ? <div className={styles.chatRoom}>

                        <div className={styles.chatContainer}>
                            <h1>Chat</h1>

                            <div className={styles.chattingDisplay}>

                                {messages.length !== 0 ? messages.map((item, index) => {

                                    console.log(messages)
                                    return (
                                        <div style={{ marginBottom: "20px" }} key={index}>
                                            <p style={{ fontWeight: "bold" }}>{item.sender}</p>
                                            <p>{item.data}</p>
                                        </div>
                                    )
                                }) : <p>No Messages Yet</p>}


                            </div>

                            <div className={styles.chattingArea}>
                                <TextField value={message} onChange={(e) => setMessage(e.target.value)} id="outlined-basic" label="Enter Your chat" variant="outlined" />
                                <Button variant='contained' onClick={sendMessage}>Send</Button>
                            </div>


                        </div>
                    </div> : <></>}


                    <div className={styles.buttonContainers}>
                        <IconButton onClick={handleVideo} style={{ color: "white" }}>
                            {(video === true) ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>
                        <IconButton onClick={handleEndCall} style={{ color: "red" }}>
                            <CallEndIcon  />
                        </IconButton>
                        <IconButton onClick={handleAudio} style={{ color: "white" }}>
                            {audio === true ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>

                        {screenAvailable === true ?
                            <IconButton onClick={handleScreen} style={{ color: "white" }}>
                                {screen === true ? <ScreenShareIcon /> : <StopScreenShareIcon />}
                            </IconButton> : <></>}

                        <Badge badgeContent={newMessages} max={999} color='orange'>
                            <IconButton onClick={() => setModal(!showModal)} style={{ color: "white" }}>
                                <ChatIcon />                        </IconButton>
                        </Badge>

                    </div>


                    <video className={styles.meetUserVideo} ref={localVideoref} autoPlay muted></video>

                    <div className={styles.conferenceView}>
                        {videos.map((video) => (
                            <div key={video.socketId}>
                                <video

                                    data-socket={video.socketId}
                                    ref={ref => {
                                        if (ref && video.stream) {
                                            ref.srcObject = video.stream;
                                        }
                                    }}
                                    autoPlay
                                >
                                </video>
                            </div>

                        ))}

                    </div>

                </div>

            }

        </div>
    )
}
// import React, { useEffect, useRef, useState } from 'react'
// import io from "socket.io-client";
// import { Badge, IconButton, TextField, Button } from '@mui/material';
// import VideocamIcon from '@mui/icons-material/Videocam';
// import VideocamOffIcon from '@mui/icons-material/VideocamOff'
// import CallEndIcon from '@mui/icons-material/CallEnd'
// import MicIcon from '@mui/icons-material/Mic'
// import MicOffIcon from '@mui/icons-material/MicOff'
// import ScreenShareIcon from '@mui/icons-material/ScreenShare';
// import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
// import ChatIcon from '@mui/icons-material/Chat'
// import server from '../environment';
// import styles from "../styles/videoComponent.module.css";

// const server_url = server;
// let connections = {};
// const peerConfigConnections = {
//   iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
// };

// export default function VideoMeetComponent() {
//   const socketRef = useRef(null);
//   const socketIdRef = useRef(null);

//   // two separate refs for the two local <video> elements
//   const localRefLobby = useRef(null);
//   const localRefMain = useRef(null);

//   const [videoAvailable, setVideoAvailable] = useState(false);
//   const [audioAvailable, setAudioAvailable] = useState(false);
//   const [screenAvailable, setScreenAvailable] = useState(false);

//   const [videoEnabled, setVideoEnabled] = useState(true);
//   const [audioEnabled, setAudioEnabled] = useState(true);
//   const [screenEnabled, setScreenEnabled] = useState(false);

//   const [videos, setVideos] = useState([]); // remote streams
//   const videosRef = useRef([]); // mirror to avoid stale closures

//   const [askForUsername, setAskForUsername] = useState(true);
//   const [username, setUsername] = useState("");
//   const [messages, setMessages] = useState([]);
//   const [message, setMessage] = useState("");
//   const [newMessages, setNewMessages] = useState(0);
//   const [showModal, setShowModal] = useState(true);

//   // Run only once on mount
//   useEffect(() => {
//     getPermissionsOnce();
//     // cleanup on unmount
//     return () => {
//       try {
//         if (window.localStream) {
//           window.localStream.getTracks().forEach(t => t.stop());
//         }
//         if (socketRef.current) socketRef.current.disconnect();
//       } catch (e) {}
//     }
//   }, []);

//   async function getPermissionsOnce() {
//     try {
//       // test for camera & mic by requesting each separately (or you can request both together)
//       let gotVideo = false, gotAudio = false;

//       try {
//         await navigator.mediaDevices.getUserMedia({ video: true });
//         gotVideo = true;
//       } catch (e) {
//         gotVideo = false;
//       }

//       try {
//         await navigator.mediaDevices.getUserMedia({ audio: true });
//         gotAudio = true;
//       } catch (e) {
//         gotAudio = false;
//       }

//       setVideoAvailable(gotVideo);
//       setAudioAvailable(gotAudio);
//       setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);

//       // if at least one is available, attach a local stream (muted) for preview
//       if (gotVideo || gotAudio) {
//         const s = await navigator.mediaDevices.getUserMedia({ video: gotVideo, audio: gotAudio });
//         window.localStream = s;
//         // preview in lobby video (muted) and also main video (muted)
//         if (localRefLobby.current) localRefLobby.current.srcObject = s;
//         if (localRefMain.current) localRefMain.current.srcObject = s;
//       }
//     } catch (err) {
//       console.error("getPermissions error:", err);
//     }
//   }

//   // call when user clicks Connect (after username)
//   const getMediaAndConnect = async () => {
//     // if we already have a window.localStream (from permission step) we can reuse it,
//     // but ensure the enabled flags match desired videoEnabled/audioEnabled
//     if (!window.localStream) {
//       const s = await navigator.mediaDevices.getUserMedia({ video: videoEnabled && videoAvailable, audio: audioEnabled && audioAvailable });
//       window.localStream = s;
//       if (localRefMain.current) localRefMain.current.srcObject = s;
//     } else {
//       // if toggling camera/mic, enable/disable tracks
//       window.localStream.getVideoTracks().forEach(t => (t.enabled = videoEnabled));
//       window.localStream.getAudioTracks().forEach(t => (t.enabled = audioEnabled));
//       if (localRefMain.current) localRefMain.current.srcObject = window.localStream;
//     }

//     connectToSocketServer();
//   };

//   // Screen share start/stop
//   useEffect(() => {
//     if (screenEnabled) {
//       startScreenShare();
//     } else {
//       // when screen disabled, restore camera/mic stream
//       if (window.localStream && localRefMain.current) {
//         localRefMain.current.srcObject = window.localStream;
//         // replace tracks on each connection to camera/mic (optional)
//         for (let id in connections) {
//           // remove senders for screen and add senders from localStream
//           try {
//             // modern way: replaceTrack on RTCRtpSender if possible
//             const pc = connections[id];
//             const senders = pc.getSenders ? pc.getSenders() : [];
//             window.localStream.getTracks().forEach(track => {
//               // find sender of same kind and replace, else addTrack
//               const sender = senders.find(s => s.track && s.track.kind === track.kind);
//               if (sender && sender.replaceTrack) {
//                 sender.replaceTrack(track).catch(() => pc.addTrack(track, window.localStream));
//               } else {
//                 try { pc.addTrack(track, window.localStream); } catch (e) {}
//               }
//             });
//           } catch (e) { console.log(e) }
//         }
//       }
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [screenEnabled]);

//   async function startScreenShare() {
//     if (!navigator.mediaDevices.getDisplayMedia) return alert("Screen share not supported");
//     try {
//       const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
//       // update main preview
//       if (localRefMain.current) localRefMain.current.srcObject = screenStream;
//       // send screen tracks to peers: replace senders if possible else addTrack
//       for (let id in connections) {
//         const pc = connections[id];
//         const senders = pc.getSenders ? pc.getSenders() : [];
//         screenStream.getVideoTracks().forEach(track => {
//           const sender = senders.find(s => s.track && s.track.kind === 'video');
//           if (sender && sender.replaceTrack) {
//             sender.replaceTrack(track);
//           } else {
//             try { pc.addTrack(track, screenStream); } catch (e) {}
//           }
//         });
//         screenStream.getAudioTracks().forEach(track => {
//           const sender = senders.find(s => s.track && s.track.kind === 'audio');
//           if (sender && sender.replaceTrack) {
//             sender.replaceTrack(track);
//           } else {
//             try { pc.addTrack(track, screenStream); } catch (e) {}
//           }
//         });
//       }

//       // when screen share stops, set screenEnabled false so effect restores camera
//       screenStream.getTracks().forEach(t => (t.onended = () => setScreenEnabled(false)));
//     } catch (e) {
//       console.error("startScreenShare failed", e);
//       setScreenEnabled(false);
//     }
//   }

//   // modern signaling handlers: ontrack instead of onaddstream
//   function connectToSocketServer() {
//     socketRef.current = io.connect(server_url, { secure: false });
//     socketRef.current.on('connect', () => {
//       socketRef.current.emit('join-call', window.location.href);
//       socketIdRef.current = socketRef.current.id;

//       socketRef.current.on('chat-message', (data, senderId, senderSocketId) => {
//         setMessages(prev => [...prev, { sender: senderId, data }]);
//         if (senderSocketId !== socketIdRef.current) setNewMessages(n => n + 1);
//       });

//       socketRef.current.on('signal', gotMessageFromServer);

//       socketRef.current.on('user-joined', (id, clients) => {
//         clients.forEach(socketListId => {
//           if (connections[socketListId]) return;
//           const pc = new RTCPeerConnection(peerConfigConnections);
//           connections[socketListId] = pc;

//           // send our local tracks using addTrack (modern)
//           if (window.localStream) {
//             window.localStream.getTracks().forEach(track => pc.addTrack(track, window.localStream));
//           }

//           pc.onicecandidate = (event) => {
//             if (event.candidate) socketRef.current.emit('signal', socketListId, JSON.stringify({ ice: event.candidate }));
//           };

//           // when remote tracks arrive
//           pc.ontrack = (event) => {
//             const remoteStream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
//             // update videos list
//             setVideos(prev => {
//               const exists = prev.find(v => v.socketId === socketListId);
//               if (exists) {
//                 return prev.map(v => v.socketId === socketListId ? { ...v, stream: remoteStream } : v);
//               } else {
//                 const next = [...prev, { socketId: socketListId, stream: remoteStream }];
//                 videosRef.current = next;
//                 return next;
//               }
//             });
//           };
//         });

//         // if I'm the new one (id === my socket id) create offers
//         if (id === socketIdRef.current) {
//           for (let id2 in connections) {
//             if (id2 === socketIdRef.current) continue;
//             try {
//               connections[id2].createOffer().then(desc => {
//                 connections[id2].setLocalDescription(desc).then(() => {
//                   socketRef.current.emit('signal', id2, JSON.stringify({ sdp: connections[id2].localDescription }));
//                 });
//               });
//             } catch (e) { console.log(e) }
//           }
//         }
//       });

//       socketRef.current.on('user-left', (id) => {
//         setVideos(prev => prev.filter(v => v.socketId !== id));
//         if (connections[id]) {
//           try { connections[id].close(); } catch (e) {}
//           delete connections[id];
//         }
//       });
//     });
//   }

//   // incoming signaling
//   function gotMessageFromServer(fromId, message) {
//     const signal = JSON.parse(message);
//     if (fromId === socketIdRef.current) return;
//     const pc = connections[fromId];
//     if (!pc) {
//       console.warn("No pc for", fromId);
//       return;
//     }

//     if (signal.sdp) {
//       pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(() => {
//         if (signal.sdp.type === 'offer') {
//           pc.createAnswer().then(answer => {
//             pc.setLocalDescription(answer).then(() => {
//               socketRef.current.emit('signal', fromId, JSON.stringify({ sdp: pc.localDescription }));
//             });
//           });
//         }
//       }).catch(e => console.log(e));
//     }

//     if (signal.ice) {
//       pc.addIceCandidate(new RTCIceCandidate(signal.ice)).catch(e => console.log(e));
//     }
//   }

//   // UI handlers
//   const toggleVideo = () => { setVideoEnabled(v => !v); if (window.localStream) window.localStream.getVideoTracks().forEach(t => t.enabled = !videoEnabled); }
//   const toggleAudio = () => { setAudioEnabled(a => !a); if (window.localStream) window.localStream.getAudioTracks().forEach(t => t.enabled = !audioEnabled); }
//   const toggleScreen = () => { setScreenEnabled(s => !s); }
//   const handleEndCall = () => { try { window.localStream.getTracks().forEach(t => t.stop()) } catch (e) {} window.location.href = "/" }

//   // chat
//   const sendMessage = () => {
//     if (!socketRef.current) return;
//     socketRef.current.emit('chat-message', message, username);
//     setMessage("");
//   };

//   // connect button
//   const connect = () => {
//     setAskForUsername(false);
//     getMediaAndConnect();
//   };

//   return (
//     <div>
//       {askForUsername ? (
//         <div>
//           <h2>Enter into Lobby </h2>
//           <TextField label="Username" value={username} onChange={e => setUsername(e.target.value)} variant="outlined" />
//           <Button variant="contained" onClick={connect}>Connect</Button>
//           <div>
//             <video ref={localRefLobby} autoPlay muted style={{ width: 240, height: 180 }} />
//           </div>
//         </div>
//       ) : (
//         <div className={styles.meetVideoContainer}>
//           {showModal && (
//             <div className={styles.chatRoom}>
//               <div className={styles.chatContainer}>
//                 <h1>Chat</h1>
//                 <div className={styles.chattingDisplay}>
//                   {messages.length ? messages.map((m,i) => (
//                     <div key={i} style={{ marginBottom: 12 }}>
//                       <p style={{ fontWeight: 'bold' }}>{m.sender}</p>
//                       <p>{m.data}</p>
//                     </div>
//                   )) : <p>No Messages Yet</p>}
//                 </div>
//                 <div className={styles.chattingArea}>
//                   <TextField value={message} onChange={e => setMessage(e.target.value)} label="Enter Your chat" variant="outlined" />
//                   <Button variant='contained' onClick={sendMessage}>Send</Button>
//                 </div>
//               </div>
//             </div>
//           )}

//           <div className={styles.buttonContainers}>
//             <IconButton onClick={toggleVideo} style={{ color: "white" }}>
//               {videoEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
//             </IconButton>
//             <IconButton onClick={handleEndCall} style={{ color: "red" }}>
//               <CallEndIcon />
//             </IconButton>
//             <IconButton onClick={toggleAudio} style={{ color: "white" }}>
//               {audioEnabled ? <MicIcon /> : <MicOffIcon />}
//             </IconButton>

//             {screenAvailable && (
//               <IconButton onClick={toggleScreen} style={{ color: "white" }}>
//                 {screenEnabled ? <StopScreenShareIcon /> : <ScreenShareIcon />}
//               </IconButton>
//             )}

//             <Badge badgeContent={newMessages} color='secondary'>
//               <IconButton onClick={() => { setShowModal(!showModal); setNewMessages(0); }} style={{ color: "white" }}>
//                 <ChatIcon />
//               </IconButton>
//             </Badge>
//           </div>

//           <video className={styles.meetUserVideo} ref={localRefMain} autoPlay muted />

//           <div className={styles.conferenceView}>
//             {videos.map(v => (
//               <div key={v.socketId}>
//                 <video autoPlay playsInline ref={el => { if (el && v.stream) el.srcObject = v.stream; }} />
//               </div>
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }








// export default function VideoMeetComponent() {
//     const socketRef = useRef();
//     const socketIdRef = useRef();
//     const localVideoref = useRef();
//     const videoRef = useRef([]);

//     const [videoAvailable, setVideoAvailable] = useState(true);
//     const [audioAvailable, setAudioAvailable] = useState(true);
//     const [video, setVideo] = useState(true);
//     const [audio, setAudio] = useState(true);
//     const [screen, setScreen] = useState(false);
//     const [screenAvailable, setScreenAvailable] = useState(false);
//     const [showModal, setModal] = useState(true);
//     const [messages, setMessages] = useState([]);
//     const [message, setMessage] = useState("");
//     const [newMessages, setNewMessages] = useState(0);
//     const [askForUsername, setAskForUsername] = useState(true);
//     const [username, setUsername] = useState("");
//     const [videos, setVideos] = useState([]);

//     // 🔹 Run only once — get camera + mic permission
//     useEffect(() => {
//         console.log("Requesting camera & mic permissions...");
//         getPermissions();
//     }, []); // ✅ important: empty dependency array

//     const getPermissions = async () => {
//         try {
//             const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
//             console.log("✅ Camera & mic access granted");

//             window.localStream = stream;
//             if (localVideoref.current) {
//                 localVideoref.current.srcObject = stream;
//             }

//             setVideoAvailable(true);
//             setAudioAvailable(true);
//             setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);
//         } catch (err) {
//             console.error("❌ Camera/Mic permission error:", err);
//             setVideoAvailable(false);
//             setAudioAvailable(false);
//         }
//     };

//     // ✅ Button handlers
//     const handleVideo = () => {
//         setVideo(!video);
//         toggleTrack("video", !video);
//     };

//     const handleAudio = () => {
//         setAudio(!audio);
//         toggleTrack("audio", !audio);
//     };

//     const toggleTrack = (type, state) => {
//         if (!window.localStream) return;
//         window.localStream.getTracks().forEach(track => {
//             if (track.kind === type) track.enabled = state;
//         });
//     };

//     const handleEndCall = () => {
//         if (window.localStream) {
//             window.localStream.getTracks().forEach(track => track.stop());
//         }
//         window.location.href = "/";
//     };

//     const handleScreen = async () => {
//         try {
//             if (!screen) {
//                 const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
//                 window.localStream = displayStream;
//                 if (localVideoref.current) {
//                     localVideoref.current.srcObject = displayStream;
//                 }
//             } else {
//                 getPermissions();
//             }
//             setScreen(!screen);
//         } catch (e) {
//             console.log("Screen share error:", e);
//         }
//     };

//     const sendMessage = () => {
//         socketRef.current.emit('chat-message', message, username);
//         setMessage("");
//     };

//     return (
//         <div>
//             {askForUsername ? (
//                 <div>
//                     <h2>Enter into Lobby</h2>
//                     <TextField
//                         id="outlined-basic"
//                         label="Username"
//                         value={username}
//                         onChange={e => setUsername(e.target.value)}
//                         variant="outlined"
//                     />
//                     <Button variant="contained" onClick={() => setAskForUsername(false)}>
//                         Connect
//                     </Button>

//                     {/* ✅ Show local video preview */}
//                     <div>
//                         <video ref={localVideoref} autoPlay muted style={{ width: "400px", borderRadius: "10px" }} />
//                     </div>
//                 </div>
//             ) : (
//                 <div className={styles.meetVideoContainer}>
//                     {showModal && (
//                         <div className={styles.chatRoom}>
//                             <div className={styles.chatContainer}>
//                                 <h1>Chat</h1>
//                                 <div className={styles.chattingDisplay}>
//                                     {messages.length ? (
//                                         messages.map((item, index) => (
//                                             <div key={index} style={{ marginBottom: "20px" }}>
//                                                 <p style={{ fontWeight: "bold" }}>{item.sender}</p>
//                                                 <p>{item.data}</p>
//                                             </div>
//                                         ))
//                                     ) : (
//                                         <p>No Messages Yet</p>
//                                     )}
//                                 </div>
//                                 <div className={styles.chattingArea}>
//                                     <TextField
//                                         value={message}
//                                         onChange={(e) => setMessage(e.target.value)}
//                                         id="outlined-basic"
//                                         label="Enter Your chat"
//                                         variant="outlined"
//                                     />
//                                     <Button variant="contained" onClick={sendMessage}>Send</Button>
//                                 </div>
//                             </div>
//                         </div>
//                     )}

//                     {/* Bottom control buttons */}
//                     <div className={styles.buttonContainers}>
//                         <IconButton onClick={handleVideo} style={{ color: "white" }}>
//                             {video ? <VideocamIcon /> : <VideocamOffIcon />}
//                         </IconButton>
//                         <IconButton onClick={handleEndCall} style={{ color: "red" }}>
//                             <CallEndIcon />
//                         </IconButton>
//                         <IconButton onClick={handleAudio} style={{ color: "white" }}>
//                             {audio ? <MicIcon /> : <MicOffIcon />}
//                         </IconButton>
//                         {screenAvailable && (
//                             <IconButton onClick={handleScreen} style={{ color: "white" }}>
//                                 {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
//                             </IconButton>
//                         )}
//                         <Badge badgeContent={newMessages} max={999} color='orange'>
//                             <IconButton onClick={() => setModal(!showModal)} style={{ color: "white" }}>
//                                 <ChatIcon />
//                             </IconButton>
//                         </Badge>
//                     </div>

//                     {/* ✅ Local video always visible */}
//                     <video
//                         className={styles.meetUserVideo}
//                         ref={localVideoref}
//                         autoPlay
//                         muted
//                         style={{ width: "250px", borderRadius: "10px" }}
//                     />

//                     {/* Remote videos */}
//                     <div className={styles.conferenceView}>
//                         {videos.map((video) => (
//                             <div key={video.socketId}>
//                                 <video
//                                     data-socket={video.socketId}
//                                     ref={ref => ref && (ref.srcObject = video.stream)}
//                                     autoPlay
//                                 />
//                             </div>
//                         ))}
//                     </div>
//                 </div>
//             )}
//         </div>
//     );
// }

