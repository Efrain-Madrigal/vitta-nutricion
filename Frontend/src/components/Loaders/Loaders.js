import React from 'react';
import styled from 'styled-components';

const Loader = ({ message = 'Cargando…', fullScreen = false, compact = false }) => {
  return (
    <StyledWrapper className={`${fullScreen ? 'fullscreen' : ''} ${compact ? 'compact' : ''}`} role="status" aria-live="polite" aria-label={message}>
      <div className="cube">
        <div className="topD" />
        <div>
          <span style={{ '--i': 0 }} />
          <span style={{ '--i': 1 }} />
          <span style={{ '--i': 2 }} />
          <span style={{ '--i': 3 }} />
        </div>
        <div className="cube2">
          <div>
            <span style={{ '--i': 0 }} />
            <span style={{ '--i': 1 }} />
            <span style={{ '--i': 2 }} />
            <span style={{ '--i': 3 }} />
          </div>
          <div className="cube3">
            <div className="top3" />
            <div>
              <span style={{ '--i': 0 }} />
              <span style={{ '--i': 1 }} />
              <span style={{ '--i': 2 }} />
              <span style={{ '--i': 3 }} />
            </div>
          </div>
        </div>
      </div>
      <span className="loader-message">{message}</span>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 340px;
  color: var(--color-texto-suave, #66776a);

  &.fullscreen {
    position: fixed;
    inset: 0;
    z-index: 1000;
    min-height: 100vh;
    background: var(--color-fondo, #edf3e9);
    -webkit-backdrop-filter: blur(16px);
    backdrop-filter: blur(16px);
  }

  &.compact {
    min-height: 180px;
  }

  &.compact .cube {
    animation-name: animateCompact;
    margin-bottom: -165px;
  }

  .loader-message {
    position: relative;
    z-index: 2;
    font: 600 .9rem/1.4 'Roboto', sans-serif;
  }

  @keyframes animateCompact {
    0% { transform: rotateX(-15deg) rotateY(0deg) scale(.43); }
    100% { transform: rotateX(-15deg) rotateY(-360deg) scale(.43); }
  }

  .cube {
    position: relative;
    width: 300px;
    height: 300px;
    transform-style: preserve-3d;
    transform: rotateX(-30deg);
    animation: animateD 8s linear infinite;
  }

  @keyframes animateD {
    0% {
      transform: rotateX(-15deg) rotateY(0deg);
    }

    100% {
      transform: rotateX(-15deg) rotateY(-360deg);
    }
  }

  .cube div {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
  }

  .cube2 {
    position: relative;
    width: 150px;
    height: 150px;
    transform-style: preserve-3d;
    animation: animateD2 5s ease-out infinite alternate;
  }

  @keyframes animateD2 {
    0% {
      transform: rotateX(0deg) rotateY(0deg);
    }

    100% {
      transform: rotateX(180deg) rotateY(-360deg);
    }
  }

  .cube2 div {
    position: absolute;
    top: 35px;
    left: 0;
    width: 65%;
    height: 65%;
    transform-style: preserve-3d;
  }

  .cube2 div span {
    position: absolute;
    top: 20%;
    left: 20%;
    width: 65%;
    height: 65%;
    background: transparent;
    border: 2px solid #75A982;
    transform: rotateY(calc(90deg * var(--i))) translateZ(62px);
  }

  .cube3 {
    position: absolute;
    width: 300px;
    height: 300px;
    transform-style: preserve-3d;
    transform: rotateX(-30deg);
    animation: animateD3 1s ease-in-out infinite alternate;
  }

  @keyframes animateD3 {
    0% {
      transform: rotateX(-90deg) rotateY(0deg);
    }

    100% {
      transform: rotateX(90deg) rotateY(45deg);
    }
  }

  .cube3 div {
    position: absolute;
    top: 70px;
    left: 70px;
    width: 15%;
    height: 15%;
    transform-style: preserve-3d;
  }

  .cube3 div span {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: #75A982;
    transform: rotateY(calc(90deg * var(--i))) translateZ(14px);
    box-shadow: 0px 0px 7px #75A982;
  }

  .top3 {
    position: absolute;
    top: 0;
    left: 0;
    background: #75A982;
    transform: rotateX(90deg) translateZ(14px);
    box-shadow: 0px 0px 10px #75A982;
  }
`;

export default Loader;
