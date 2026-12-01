# Water Level Monitoring System

An IoT-based water level monitoring and alarm system using ESP32, ultrasonic and water-level sensors.

## Project Purpose

The purpose of this project is to develop an automated water-level monitoring system that helps users monitor water levels and identify potentially dangerous conditions. By using IoT technology, sensor readings can be collected and transmitted to a web-based dashboard, allowing users to monitor water conditions remotely and receive alerts when predefined water-level thresholds are reached.

## Project Overview

The system monitors water levels in real time, transmits sensor readings through Wi-Fi, and stores the collected data in a MySQL database.

A web-based dashboard built with React allows users to monitor current water levels, view historical readings, and track alert events.

## Technology Stack

- **Hardware:** ESP32, Ultrasonic Sensor, Water-Level Sensor, Buzzer
- **Backend:** PHP 8+
- **Database:** MySQL / MariaDB
- **Frontend:** React, TypeScript, Vite
- **Styling:** Tailwind CSS
- **Communication:** HTTP POST / JSON
- **Development Environment:** XAMPP / Apache

## Main Features

- Real-time water-level monitoring
- Water-level percentage display
- Sensor status monitoring
- Historical sensor data
- Alert event tracking
- Web-based monitoring dashboard

## Project Architecture

```text
ESP32 + Sensors
      |
      v
PHP REST API
      |
      v
MySQL Database
      |
      v
React Web Dashboard
```