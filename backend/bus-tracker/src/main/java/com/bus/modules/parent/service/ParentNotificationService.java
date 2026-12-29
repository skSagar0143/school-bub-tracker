package com.bus.modules.parent.service;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bus.modules.parent.dto.ParentNotificationResponse;
import com.bus.modules.parent.entity.ParentNotificationEntity;
import com.bus.modules.parent.repository.ParentNotificationRepository;
import com.bus.modules.students.entity.StudentsEntity;
import com.bus.modules.students.repository.StudentsRepository;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.repository.TripStudentRepository;
import com.bus.modules.user.entity.User;
import com.bus.modules.user.entity.UserRole;
import com.bus.modules.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class ParentNotificationService {

    private final ParentNotificationRepository notificationRepository;
    private final StudentsRepository studentsRepository;
    private final UserRepository userRepository;
    private final TripRepository tripRepository;
    private final TripStudentRepository tripStudentRepository;

    @Transactional(readOnly = true)
    public List<ParentNotificationResponse> getNotifications(UUID parentUserId) {
        requireParent(parentUserId);
        return notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc(parentUserId)
                .stream().map(ParentNotificationResponse::from).toList();
    }

    public ParentNotificationResponse markAsRead(UUID parentUserId, Long notificationId) {
        requireParent(parentUserId);
        ParentNotificationEntity notification = notificationRepository
                .findByIdAndRecipientUserId(notificationId, parentUserId)
                .orElseThrow(() -> new AccessDeniedException("Notification not found for this parent account."));
        notification.setRead(true);
        return ParentNotificationResponse.from(notificationRepository.save(notification));
    }

    public void notifyTripEvent(Long tripId, String event) {
        TripEntity trip = tripRepository.findById(tripId).orElse(null);
        if (trip == null) return;

        String title;
        String message;
        if ("IN_PROGRESS".equals(event)) {
            title = "Bus trip started";
            message = "The bus carrying your child has started its journey.";
        } else if ("COMPLETED".equals(event)) {
            title = "Bus trip completed";
            message = "The scheduled bus journey carrying your child has been completed.";
        } else if ("CANCELLED".equals(event)) {
            title = "Bus trip cancelled";
            message = "The scheduled bus journey carrying your child has been cancelled. Please contact the school for details.";
        } else {
            return;
        }

        tripStudentRepository.findByTripIdOrderByStopNameAscStudentNameAsc(tripId)
                .forEach(tripStudent -> createForStudent(tripStudent.getStudentId(), tripId,
                        "TRIP_" + event, title, message));
    }

    public void notifyStudentEvent(Long studentId, Long tripId, String status) {
        String title;
        String message;
        switch (status) {
            case "BOARDED" -> {
                title = "Child boarded the bus";
                message = "Your child has been marked as boarded on the school bus.";
            }
            case "DROPPED" -> {
                title = "Child dropped at stop";
                message = "Your child has been marked as dropped at the assigned stop.";
            }
            case "ABSENT" -> {
                title = "Child marked absent";
                message = "Your child was marked absent for this bus journey.";
            }
            default -> {
                return;
            }
        }
        createForStudent(studentId, tripId, "STUDENT_" + status, title, message);
    }

    private void createForStudent(Long studentId, Long tripId, String type, String title, String message) {
        StudentsEntity student = studentsRepository.findById(studentId).orElse(null);
        if (student == null || student.getParentEmail() == null || student.getParentEmail().isBlank()) return;

        User parent = userRepository.findByEmailIgnoreCase(student.getParentEmail().trim())
                .filter(User::isEnabled)
                .filter(user -> user.getRole() == UserRole.PARENT)
                .orElse(null);
        if (parent == null) return;

        ParentNotificationEntity notification = new ParentNotificationEntity();
        notification.setRecipientUserId(parent.getId());
        notification.setStudentId(student.getId());
        notification.setTripId(tripId);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setRead(false);
        notificationRepository.save(notification);
    }

    private void requireParent(UUID parentUserId) {
        userRepository.findById(parentUserId)
                .filter(User::isEnabled)
                .filter(user -> user.getRole() == UserRole.PARENT)
                .orElseThrow(() -> new AccessDeniedException("An active parent account is required."));
    }
}
